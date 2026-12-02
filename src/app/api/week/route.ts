import { NextResponse } from "next/server";
import { getWeekView } from "@/lib/data";
import { isoDateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("start") ?? undefined;

  const parsed = raw === undefined ? { success: true as const, data: undefined } : isoDateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error?.issues[0]?.message ?? "invalid start (expected YYYY-MM-DD)" },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await getWeekView(parsed.data));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
