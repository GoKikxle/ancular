"use client";

import { useRef, useState } from "react";
import { grantPreviewConsent, withdrawPreviewConsent } from "@/app/e/[code]/actions";
import { createClient } from "@/lib/supabase/client";
import { CONSENT_VERSION, CONSENT_VERSION_V3 } from "@/lib/events";
import { plainError } from "@/lib/errors";
import { toVectorLiteral, type FaceModel } from "@/lib/face";
import { ConsentStep } from "./ConsentStep";
import { SelfieCamera } from "./SelfieCamera";
import { PhotoResults } from "./PhotoResults";

export type Match = {
  photo_id: string;
  distance: number;
  confidence: "sure" | "maybe";
  confirmed?: boolean;
};

/**
 * Safety net for v2 events: only trust how close a photo's face is to the guest's own
 * selfie. A photo counts as theirs only when it's very close; a little further and we
 * ask "Is this you?"; anything else (including photos pulled in only because they look
 * like another match, which can chain onto other people in group and crowd shots) is
 * not shown. Photos the guest confirmed always stay.
 */
const V2_SURE = 0.32;
const V2_MAYBE = 0.38;
export function strictV2(list: Match[]): Match[] {
  return list
    .filter((m) => m.confirmed || m.distance <= V2_MAYBE)
    .map((m) => (m.confirmed ? m : { ...m, confidence: m.distance <= V2_SURE ? "sure" : "maybe" }));
}

type Stage = "consent" | "selfie" | "angle" | "searching" | "results";

type Props = {
  eventId: string;
  eventName: string;
  hasConsent: boolean;
  initialMatches: Match[];
  /** Local preview: consent stays on this device's session. The selfie is not uploaded or saved. */
  preview?: boolean;
  /** The event's face model; selfie codes must come from the same one. */
  faceModel?: FaceModel;
  /** 500+ guests expected: say up front that not everyone is photographed. */
  bigEvent?: boolean;
};

export function GuestFinder({
  eventId,
  eventName,
  hasConsent,
  initialMatches: rawInitial,
  preview = false,
  faceModel = "v1",
  bigEvent = false,
}: Props) {
  const safe = (list: Match[]) => (faceModel === "v2" ? strictV2(list) : list);
  const initialMatches = safe(rawInitial);
  const [stage, setStage] = useState<Stage>(
    !hasConsent ? "consent" : initialMatches.length ? "results" : "selfie"
  );
  const [matches, setMatches] = useState<Match[]>(initialMatches);
  const [error, setError] = useState<string | null>(null);
  const [searchedOnce, setSearchedOnce] = useState(initialMatches.length > 0);
  // The selfie face codes (front, and turned if taken), kept in memory for this visit
  // only (never saved), so a "yes, that's me" can search again for more angles.
  const faceCodes = useRef<number[][]>([]);
  const refining = useRef(false);

  async function agree() {
    setError(null);
    if (preview) {
      const result = await grantPreviewConsent(eventId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setStage("selfie");
      return;
    }
    const { error: err } = await createClient().rpc("grant_face_consent", {
      p_event: eventId,
      p_wording_version: faceModel === "v3" ? CONSENT_VERSION_V3 : CONSENT_VERSION,
      p_adult: true,
    });
    if (err) {
      setError(plainError(err.message, "Could not save that. Try again."));
      return;
    }
    setStage("selfie");
  }

  // Ask the database for photos matching these selfie codes. Falls back to the
  // older one-code search if the database hasn't been updated yet.
  /** v3: the selfies go to the server, are compared on AWS, and aren't stored. */
  async function runSearchV3(images: Blob[]): Promise<{ data: Match[] | null; error: { message: string } | null }> {
    const form = new FormData();
    images.forEach((b, i) => form.append("selfie", b, `selfie-${i}.jpg`));
    const res = await fetch(`/api/events/${eventId}/search`, { method: "POST", body: form }).catch(() => null);
    if (!res) return { data: null, error: { message: "Could not search just now. Check your connection and try again." } };
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { data: null, error: { message: body.error ?? "Could not search just now. Try again." } };
    return { data: (body.matches ?? []) as Match[], error: null };
  }

  async function runSearch(codes: number[][]) {
    if (faceModel === "v3") return runSearchV3(selfies.current);
    const supabase = createClient();
    const res = await supabase.rpc("find_my_photos", {
      p_event: eventId,
      p_codes: codes.map(toVectorLiteral),
    });
    if (res.error && /find_my_photos|function/i.test(res.error.message) && faceModel === "v1") {
      return supabase.rpc("match_my_face", { p_event: eventId, p_embedding: toVectorLiteral(codes[0]) });
    }
    return res;
  }

  // v3: selfies kept in memory only, for the head-turned step and refreshing results.
  const selfies = useRef<Blob[]>([]);
  function gotFrontImage(jpeg: Blob) {
    selfies.current = [jpeg];
    setStage("angle");
  }

  // First selfie done: ask for a quick second one with the head turned.
  function gotFront(embedding: number[]) {
    faceCodes.current = [embedding];
    setStage("angle");
  }

  async function search(codes: number[][]) {
    setStage("searching");
    setError(null);
    if (preview) {
      // The face code never leaves this function. Nothing is saved or sent.
      setMatches([]);
      setSearchedOnce(true);
      setStage("results");
      return;
    }
    faceCodes.current = codes;
    const { data, error: err } = await runSearch(codes);
    if (err) {
      setError(plainError(err.message, "Could not search just now. Try again."));
      setStage("selfie");
      return;
    }
    setMatches(safe((data ?? []) as Match[]));
    setSearchedOnce(true);
    setStage("results");
  }

  // Quietly search again after a confirmation: confirmed photos act as extra
  // reference faces, which finds side profiles the selfie alone missed.
  async function refine() {
    if (preview || refining.current) return;
    if (faceModel === "v3" ? selfies.current.length === 0 : faceCodes.current.length === 0) return;
    refining.current = true;
    const { data } = await runSearch(faceCodes.current);
    refining.current = false;
    if (data) setMatches(safe(data as Match[]));
  }

  async function withdraw() {
    faceCodes.current = [];
    selfies.current = [];
    if (preview) {
      const result = await withdrawPreviewConsent(eventId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setMatches([]);
      setSearchedOnce(false);
      setStage("consent");
      return;
    }
    const { error: err } = await createClient().rpc("withdraw_face_consent", { p_event: eventId });
    if (err) {
      setError(plainError(err.message, "Could not withdraw that. Try again."));
      return;
    }
    setMatches([]);
    setSearchedOnce(false);
    setStage("consent");
  }

  return (
    <div>
      {error && (
        <p role="alert" className="t-ui mb-6 rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {error}
        </p>
      )}

      {stage === "consent" && <ConsentStep eventName={eventName} onAgree={agree} onDevice={faceModel !== "v3"} />}

      {stage === "selfie" && (
        <div className="max-w-xl">
          <p className="t-meta">Step 1 of 2</p>
          <h1 className="display mt-3">Take a selfie</h1>
          <p className="t-lead t-muted mt-5">
            Face the camera in good light, just you in the picture.{" "}
            {faceModel === "v3" ? "It's only used to find your photos and isn't kept." : "The photo stays on your phone."}
          </p>
          {bigEvent && (
            <p className="t-meta mt-3">
              Big event: the photographers capture lots of guests, but not everyone. If you weren&apos;t photographed,
              nothing will show.
            </p>
          )}
          <div className="mt-8">
            <SelfieCamera onFace={gotFront} onImage={gotFrontImage} model={faceModel} />
          </div>
          {searchedOnce && (
            <button type="button" className="btn btn-quiet btn-lg mt-2 w-full max-w-sm" onClick={() => setStage("results")}>
              Back to my photos
            </button>
          )}
        </div>
      )}

      {stage === "angle" && (
        <div className="max-w-xl">
          <p className="t-meta">Step 2 of 2</p>
          <h1 className="display mt-3">Now turn your head a little</h1>
          <p className="t-lead t-muted mt-5">
            Look slightly to one side, as if someone just called your name. This finds the photos taken of you from
            the side.
          </p>
          <div className="mt-8">
            <SelfieCamera
              key="angle"
              onFace={(code) => search([...faceCodes.current, code])}
              onImage={(jpeg) => {
                selfies.current = [...selfies.current.slice(0, 1), jpeg];
                search([]);
              }}
              model={faceModel}
              angled
            />
          </div>
          <button
            type="button"
            className="btn btn-quiet btn-lg mt-2 w-full max-w-sm"
            onClick={() => search(faceCodes.current)}
          >
            Skip this step
          </button>
        </div>
      )}

      {stage === "searching" && (
        <div aria-live="polite" aria-busy="true">
          <h1 className="display">Looking for you…</h1>
          <p className="t-lead t-muted mt-4">Checking every photo from the event. This takes a few seconds.</p>
          <ul aria-hidden="true" className="mt-8 columns-2 gap-2 md:mt-12 md:columns-3 md:gap-8 lg:columns-4">
            {[5, 4, 6, 4, 5, 6, 4, 5].map((h, i) => (
              <li key={i} className="mb-2 break-inside-avoid md:mb-8">
                <span className="skeleton block rounded-[2px]" style={{ aspectRatio: `4 / ${h}` }} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {stage === "results" && (
        <PhotoResults
          eventId={preview ? null : eventId}
          eventName={eventName}
          matches={matches}
          onChange={setMatches}
          onSearchAgain={() => setStage("selfie")}
          onWithdraw={withdraw}
          onConfirmed={refine}
        />
      )}
    </div>
  );
}
