import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import RoundConfig from "@/models/RoundConfig";
import LiveSession from "@/models/LiveSession";
import { parseRoundNumber } from "@/lib/round-types";
import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ roundNumber: string }>;
  },
) {
  try {
    const { roundNumber: rawRoundNumber } = await params;

    // Validate and narrow the round number to 1 | 2 | 3
    const round = parseRoundNumber(rawRoundNumber);

    if (round === null) {
      return NextResponse.json(
        { success: false, message: "Invalid round number." },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (typeof body.eventId !== "string" || !body.eventId.trim()) {
      return NextResponse.json(
        { success: false, message: "Event ID required." },
        { status: 400 },
      );
    }

    await requireEventAccess(body.eventId);
    await connectDB();

    const config = await RoundConfig.findOne({
      eventId: body.eventId,
      roundNumber: round,
    });

    if (!config) {
      return NextResponse.json(
        { success: false, message: "Round not found." },
        { status: 404 },
      );
    }

    if (config.status !== "published") {
      return NextResponse.json(
        {
          success: false,
          message: "Only published rounds can be completed.",
        },
        { status: 409 },
      );
    }

    const liveSession = await LiveSession.findOne({
      eventId: body.eventId,
      roundNumber: round,
    });

    if (liveSession && liveSession.status !== "completed") {
      return NextResponse.json(
        {
          success: false,
          message: "Complete the live session before completing this round.",
        },
        { status: 409 },
      );
    }

    config.status = "completed";

    await config.save();

    return NextResponse.json({
      success: true,
      message: "Round completed successfully.",
      round: config,
    });
  } catch (error) {
    console.error("Complete round error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to complete round.",
      },
      { status: 500 },
    );
  }
}
