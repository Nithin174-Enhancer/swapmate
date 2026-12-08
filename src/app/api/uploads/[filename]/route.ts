import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";

const UPLOAD_DIR = path.join(os.tmpdir(), "swapmate-uploads");

const MIME_MAP: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const safeName = path.basename(filename);
  const fullPath = path.join(UPLOAD_DIR, safeName);

  if (!fs.existsSync(fullPath)) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const ext = safeName.split(".").pop()?.toLowerCase() || "png";
  const contentType = MIME_MAP[ext] || "application/octet-stream";
  const data = fs.readFileSync(fullPath);

  return new NextResponse(data, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
