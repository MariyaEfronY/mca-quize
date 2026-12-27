import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";
import LiveSession from "@/models/LiveSession";

import { getRemainingSeconds } from "@/lib/live-session-service";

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

    if (!session || session.status !== "running") {
      return NextResponse.json(
        { success: false, message: "No running session" },
        { status: 400 },
      );
    }

    if (!session.timer.isActive) {
      return NextResponse.json(
        { success: false, message: "Timer is not active" },
        { status: 400 },
      );
    }

    const remainingSeconds = getRemainingSeconds(session.timer);

    if (remainingSeconds <= 0) {
      session.timer.isActive = false;
      await session.save();

      return NextResponse.json(
        { success: false, message: "Timer has expired" },
        { status: 400 },
      );
    }

    session.timer.pausedAt = new Date();
    session.timer.isActive = false;

    await session.save();

    return NextResponse.json({
      success: true,
      message: "Timer paused",
      remainingSeconds,
    });
  } catch (error) {
    console.error("Pause timer error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to pause timer" },
      { status: 500 },
    );
  }
}
