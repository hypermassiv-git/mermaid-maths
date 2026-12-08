import { getAddress, isAddress } from "viem";
import { getPositions } from "@/lib/data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const BAD_ADDRESS = "That doesn't look like a wallet address. It should start with 0x and be 42 characters long.";

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("address")?.trim() ?? "";
  if (!isAddress(raw, { strict: false })) return Response.json({ error: BAD_ADDRESS }, { status: 400 });
  try {
    const value = await getPositions(getAddress(raw));
    return Response.json(value, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
  } catch (e) {
    console.error("[api/positions]", e);
    return Response.json({ error: "We couldn't reach Neverland's markets right now. Try again in a minute." }, { status: 503 });
  }
}
