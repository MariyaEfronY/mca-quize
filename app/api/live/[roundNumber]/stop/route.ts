import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";
import LiveSession from "@/models/LiveSession";

type Context = {
  params: Promise<{
    roundNumber: string;
  }>;
};

export async function PATCH(request: NextRequest, context: Context) {
  try {
    await connectDB();

    const { roundNumber: rawRound } = await context.params;

    const roundNumber = parseRoundNumber(rawRound);

    const { eventId } = await request.json();

    if (!eventId || roundNumber === null) {
      return NextResponse.json(
        { success: false, message: "Invalid parameters" },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const session = await LiveSession.findOne({
      eventId,
      roundNumber,
    });

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: "Live session not found",
        },
        { status: 404 },
      );
    }

    if (session.status !== "running") {
      return NextResponse.json(
        {
          success: false,
          message: "Session is not running",
        },
        { status: 400 },
      );
    }

    session.status = "paused";
    session.timer.isActive = false;

    if (!session.timer.pausedAt) {
      session.timer.pausedAt = new Date();
    }

    await session.save();

    return NextResponse.json({
      success: true,
      message: "Live session stopped",
      session,
    });
  } catch (error) {
    console.error("Stop live session error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to stop live session",
      },
      { status: 500 },
    );
  }
}
