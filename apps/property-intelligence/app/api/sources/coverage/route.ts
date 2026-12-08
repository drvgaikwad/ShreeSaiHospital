import { NextResponse } from "next/server";
import { getMaharashtraSourceCatalog } from "@/lib/sources/maharashtra-catalog";

export const runtime = "nodejs";
export const dynamic = "force-static";

/**
 * Public source-coverage catalogue. This reports research and connector status;
 * it does not query government portals or claim that records are available.
 */
export async function GET() {
  return NextResponse.json(getMaharashtraSourceCatalog(), {
    headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" }
  });
}
