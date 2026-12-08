import { getMarkets } from "@/lib/data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  try {
    return Response.json(await getMarkets(), {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (e) {
    console.error("[api/markets]", e);
    return Response.json({ error: "We couldn't reach Neverland's markets right now. Try again in a minute." }, { status: 503 });
  }
}
