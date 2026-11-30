import { NextResponse } from "next/server";
import { CreateCollectionCommand, DeleteCollectionCommand, IndexFacesCommand, RekognitionClient, SearchFacesByImageCommand } from "@aws-sdk/client-rekognition";

// TEMPORARY calibration of Rekognition thresholds on public stock photos (public/calibration).
// Removed after calibration. Only touches the "ancular-calibration" collection.
const TOKEN = "CSm8yBsPN7hqhhPJR8kM594vHh3l3i-C";
const COLLECTION = "ancular-calibration";
export const maxDuration = 60;

function rk() {
  return new RekognitionClient({
    region: process.env.AWS_REGION || "eu-west-2",
    credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID!, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY! },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("token") !== TOKEN) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const step = url.searchParams.get("step");
  const origin = url.origin;
  const c = rk();
  try {
    if (step === "create") {
      await c.send(new CreateCollectionCommand({ CollectionId: COLLECTION })).catch((e) => {
        if (e?.name !== "ResourceAlreadyExistsException") throw e;
      });
      return NextResponse.json({ ok: true });
    }
    if (step === "index") {
      const ids = (url.searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 12);
      const out: Record<string, number> = {};
      await Promise.all(
        ids.map(async (id) => {
          const bytes = new Uint8Array(await (await fetch(`${origin}/calibration/${id}.jpg`)).arrayBuffer());
          const r = await c.send(new IndexFacesCommand({ CollectionId: COLLECTION, Image: { Bytes: bytes }, ExternalImageId: id, MaxFaces: 100, QualityFilter: "AUTO" }));
          out[id] = r.FaceRecords?.length ?? 0;
        })
      );
      return NextResponse.json({ out });
    }
    if (step === "search") {
      const name = url.searchParams.get("name");
      const bytes = new Uint8Array(await (await fetch(`${origin}/calibration/selfie-${name}.jpg`)).arrayBuffer());
      const r = await c.send(new SearchFacesByImageCommand({ CollectionId: COLLECTION, Image: { Bytes: bytes }, MaxFaces: 4096, FaceMatchThreshold: 70, QualityFilter: "AUTO" }));
      const best: Record<string, number> = {};
      for (const m of r.FaceMatches ?? []) {
        const id = m.Face?.ExternalImageId ?? "";
        best[id] = Math.max(best[id] ?? 0, +(m.Similarity ?? 0).toFixed(2));
      }
      return NextResponse.json({ best });
    }
    if (step === "cleanup") {
      await c.send(new DeleteCollectionCommand({ CollectionId: COLLECTION }));
      return NextResponse.json({ ok: true });
    }
  } catch (e) {
    return NextResponse.json({ error: String((e as Error)?.name) + ": " + String((e as Error)?.message) }, { status: 500 });
  }
  return NextResponse.json({ error: "step?" }, { status: 400 });
}
