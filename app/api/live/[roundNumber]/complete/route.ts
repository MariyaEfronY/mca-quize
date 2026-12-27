import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";
import LiveSession from "@/models/LiveSession";
import RoundConfig from "@/models/RoundConfig";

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

    if (session && session.status === "running") {
      return NextResponse.json(
        {
          success: false,
          message: "Complete or stop the current team session first",
        },
        { status: 409 },
      );
    }

    const config = await RoundConfig.findOneAndUpdate(
      {
        eventId,
        roundNumber,
        status: "published",
      },
      {
        $set: {
          status: "completed",
        },
      },
      {
        new: true,
      },
    );

    if (!config) {
      return NextResponse.json(
        {
          success: false,
          message: "Published round configuration not found",
        },
        { status: 404 },
      );
    }

    if (session) {
      session.status = "completed";
      session.answerRevealed = false;
      session.timer.isActive = false;
      session.completedAt = new Date();

      await session.save();
    }

    return NextResponse.json({
      success: true,
      message: `Round ${roundNumber} completed successfully`,
      round: config,
    });
  } catch (error) {
    console.error("Complete round error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to complete round",
      },
      { status: 500 },
    );
  }
}
