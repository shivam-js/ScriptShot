import { NextRequest } from "next/server";
import { isRequestAuthorized } from "@/lib/auth";
import { getFalClient } from "@/lib/fal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB safety limit
const ALLOWED_MIME_PREFIXES = ["image/", "video/", "audio/"];
const ALLOWED_EXACT_MIMES = new Set(["application/pdf", "text/plain"]);

/**
 * POST /api/upload
 * Uploads a user-selected local image, video, audio, or document to fal storage
 * strictly on the server so FAL_KEY is never exposed to the browser.
 */
export async function POST(req: NextRequest) {
  if (!isRequestAuthorized(req)) {
    return Response.json(
      { error: "Unauthorized. Please sign in first." },
      { status: 401 }
    );
  }

  let client: ReturnType<typeof getFalClient>;
  try {
    client = getFalClient();
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "FAL_KEY is not configured." },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return Response.json({ error: "Expected multipart/form-data upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "No file provided in field 'file'." }, { status: 400 });
  }

  if (file.size === 0) {
    return Response.json({ error: "Uploaded file is empty." }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return Response.json(
      { error: "File exceeds the 25 MB limit. Please upload a smaller file." },
      { status: 413 }
    );
  }

  const mimeType = file.type || "application/octet-stream";
  const isAllowed =
    ALLOWED_MIME_PREFIXES.some((prefix) => mimeType.startsWith(prefix)) ||
    ALLOWED_EXACT_MIMES.has(mimeType);

  if (!isAllowed) {
    return Response.json(
      { error: `Unsupported file type (${mimeType}). Upload an image, video, audio, PDF, or text file.` },
      { status: 415 }
    );
  }

  try {
    const url = await client.storage.upload(file);
    return Response.json({
      url,
      mimeType,
      fileName: file.name,
      kind: mimeType.startsWith("image/") ? "image" : "file",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to upload file to fal storage.";
    return Response.json({ error: message }, { status: 500 });
  }
}
