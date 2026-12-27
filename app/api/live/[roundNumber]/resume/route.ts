import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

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

    if (!roundNumber) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number",
        },
        { status: 400 },
      );
    }

    const body = await request.json();
    const { eventId } = body;

    if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid eventId",
        },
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
        {
          success: false,
          message: "No running session",
        },
        { status: 400 },
      );
    }

    if (session.timer.isActive || !session.timer.pausedAt) {
      return NextResponse.json(
        {
          success: false,
          message: "Timer is not paused",
        },
        { status: 400 },
      );
    }

    const pausedDuration = Math.floor(
      (Date.now() - new Date(session.timer.pausedAt).getTime()) / 1000,
    );

    session.timer.totalPausedSeconds =
      (session.timer.totalPausedSeconds || 0) + pausedDuration;

    session.timer.pausedAt = null;
    session.timer.isActive = true;

    await session.save();

    return NextResponse.json({
      success: true,
      message: "Timer resumed",
      timer: session.timer,
    });
  } catch (error) {
    console.error("Resume timer error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to resume timer",
      },
      { status: 500 },
    );
  }
}
