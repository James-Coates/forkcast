import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

export const preferredRegion = "fra1";

export async function GET() {
  const file = await readFile(path.join(process.cwd(), "openapi", "openapi.yaml"), "utf8");
  return new NextResponse(file, {
    headers: { "Content-Type": "application/yaml; charset=utf-8" },
  });
}
