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

    if (!session || session.status !== "running") {
      return NextResponse.json(
        {
          success: false,
          message: "No active live session",
        },
        { status: 404 },
      );
    }

    if (session.answerRevealed) {
      return NextResponse.json({
        success: true,
        message: "Answer is already revealed",
      });
    }

    session.answerRevealed = true;

    await session.save();

    return NextResponse.json({
      success: true,
      message: "Answer revealed successfully",
      currentQuestionId: session.currentQuestionId,
      answerRevealed: true,
    });
  } catch (error) {
    console.error("Reveal answer error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to reveal answer",
      },
      { status: 500 },
    );
  }
}
