import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { validateRoundReadiness } from "@/lib/round-readiness";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ roundNumber: string }>;
  },
) {
  try {
    const { roundNumber } = await params;

    const round = Number(roundNumber);

    if (![1, 2, 3].includes(round)) {
      return NextResponse.json(
        { success: false, message: "Invalid round number." },
        { status: 400 },
      );
    }

    const eventId = request.nextUrl.searchParams.get("eventId");

    if (!eventId) {
      return NextResponse.json(
        { success: false, message: "Event ID required." },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);
    await connectDB();

    const result = await validateRoundReadiness(eventId, round as 1 | 2 | 3);

    return NextResponse.json({
      success: true,
      validation: result,
    });
  } catch (error) {
    console.error("Round validation error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to validate round.",
      },
      { status: 500 },
    );
  }
}
