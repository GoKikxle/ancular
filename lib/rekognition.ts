import "server-only";
import {
  CreateCollectionCommand,
  DeleteCollectionCommand,
  DeleteFacesCommand,
  IndexFacesCommand,
  RekognitionClient,
  SearchFacesByImageCommand,
  type FaceRecord,
} from "@aws-sdk/client-rekognition";

/**
 * Face matching with Amazon Rekognition ("v3" events). Faces are found and compared on
 * AWS in the London region. Each event has its own collection; a photo's faces are
 * stored there with the photo id as the external id. Selfies are searched and never
 * stored: SearchFacesByImage doesn't add faces to the collection.
 */

/** Same person: Rekognition similarity at or above this counts as "yours". */
export const SURE_SIMILARITY = 97;
/** "Is this you?" from here up to SURE_SIMILARITY. Below this, not shown. */
export const MAYBE_SIMILARITY = 90;

let client: RekognitionClient | null = null;

export function rekognitionEnabled() {
  return !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
}

function rk() {
  if (!client) {
    client = new RekognitionClient({
      region: process.env.AWS_REGION || "eu-west-2",
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    });
  }
  return client;
}

export function collectionId(eventId: string) {
  return `ancular-${eventId}`;
}

function errName(err: unknown) {
  return (err as { name?: string })?.name ?? "";
}

async function ensureCollection(eventId: string) {
  try {
    await rk().send(new CreateCollectionCommand({ CollectionId: collectionId(eventId) }));
  } catch (err) {
    if (errName(err) !== "ResourceAlreadyExistsException") throw err;
  }
}

export type IndexedFace = { faceId: string; box: { x: number; y: number; w: number; h: number }; confidence: number };

/** Find and store every face in one event photo. Creates the event's collection if needed. */
export async function indexPhotoFaces(eventId: string, photoId: string, jpeg: Uint8Array): Promise<IndexedFace[]> {
  const run = () =>
    rk().send(
      new IndexFacesCommand({
        CollectionId: collectionId(eventId),
        Image: { Bytes: jpeg },
        ExternalImageId: photoId,
        MaxFaces: 100,
        QualityFilter: "AUTO",
        DetectionAttributes: [],
      })
    );
  let out;
  try {
    out = await run();
  } catch (err) {
    if (errName(err) !== "ResourceNotFoundException") throw err;
    await ensureCollection(eventId);
    out = await run();
  }
  return (out.FaceRecords ?? [])
    .map((r: FaceRecord) => ({
      faceId: r.Face?.FaceId ?? "",
      confidence: r.Face?.Confidence ?? 0,
      box: {
        x: +(r.Face?.BoundingBox?.Left ?? 0).toFixed(4),
        y: +(r.Face?.BoundingBox?.Top ?? 0).toFixed(4),
        w: +(r.Face?.BoundingBox?.Width ?? 0).toFixed(4),
        h: +(r.Face?.BoundingBox?.Height ?? 0).toFixed(4),
      },
    }))
    .filter((f) => f.faceId);
}

export type SelfieMatch = { photoId: string; similarity: number };

export class SelfieError extends Error {
  constructor(public reason: "no-face" | "unclear") {
    super(reason);
  }
}

/**
 * Photos in this event with the selfie's face in them. The selfie's largest face is used.
 * Returns the best similarity per photo, highest first.
 */
export async function searchSelfie(eventId: string, jpeg: Uint8Array): Promise<SelfieMatch[]> {
  let out;
  try {
    out = await rk().send(
      new SearchFacesByImageCommand({
        CollectionId: collectionId(eventId),
        Image: { Bytes: jpeg },
        MaxFaces: 4096,
        FaceMatchThreshold: MAYBE_SIMILARITY,
        QualityFilter: "AUTO",
      })
    );
  } catch (err) {
    const name = errName(err);
    if (name === "ResourceNotFoundException") return []; // no photos with faces yet
    if (name === "InvalidParameterException") throw new SelfieError("no-face");
    throw err;
  }
  const best = new Map<string, number>();
  for (const m of out.FaceMatches ?? []) {
    const photoId = m.Face?.ExternalImageId;
    const sim = m.Similarity ?? 0;
    if (photoId && sim > (best.get(photoId) ?? 0)) best.set(photoId, sim);
  }
  return [...best.entries()].map(([photoId, similarity]) => ({ photoId, similarity })).sort((a, b) => b.similarity - a.similarity);
}

/** Remove a photo's faces (photo deleted or re-scanned). */
export async function deleteFaces(eventId: string, faceIds: string[]) {
  for (let i = 0; i < faceIds.length; i += 4096) {
    try {
      await rk().send(new DeleteFacesCommand({ CollectionId: collectionId(eventId), FaceIds: faceIds.slice(i, i + 4096) }));
    } catch (err) {
      if (errName(err) !== "ResourceNotFoundException") throw err;
    }
  }
}

/** Remove all of an event's face data (event deleted). */
export async function deleteCollection(eventId: string) {
  try {
    await rk().send(new DeleteCollectionCommand({ CollectionId: collectionId(eventId) }));
  } catch (err) {
    if (errName(err) !== "ResourceNotFoundException") throw err;
  }
}
