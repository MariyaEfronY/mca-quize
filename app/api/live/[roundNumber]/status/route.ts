import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";
import LiveSession from "@/models/LiveSession";
import TeamAssignment from "@/models/TeamAssignment";

import { getRemainingSeconds } from "@/lib/live-session-service";

type Context = {
  params: Promise<{
    roundNumber: string;
  }>;
};

export async function GET(request: NextRequest, context: Context) {
  try {
    await connectDB();

    const { roundNumber: rawRound } = await context.params;

    const roundNumber = parseRoundNumber(rawRound);

    const eventId = new URL(request.url).searchParams.get("eventId");

    if (
      !eventId ||
      !mongoose.Types.ObjectId.isValid(eventId) ||
      roundNumber === null
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid parameters",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const session = await LiveSession.findOne({
      eventId,
      roundNumber,
    })
      .populate("currentTeamId", "teamName teamCode teamOrder")
      .lean();

    if (!session) {
      return NextResponse.json({
        success: true,
        active: false,
        message: "No live session available",
      });
    }

    const assignment = session.currentTeamId
      ? await TeamAssignment.findOne({
          eventId,
          teamId: session.currentTeamId,
          roundNumber,
        }).lean()
      : null;

    const remainingSeconds = getRemainingSeconds(session.timer);

    return NextResponse.json({
      success: true,
      active: true,

      session: {
        eventId: session.eventId,
        roundNumber: session.roundNumber,

        team: session.currentTeamId,

        currentQuestionId: session.currentQuestionId,

        currentQuestionSequence: session.currentQuestionSequence,

        totalQuestions: assignment?.questions.length || 0,

        status: session.status,

        answerRevealed: session.answerRevealed,

        timer: {
          durationSeconds: session.timer.durationSeconds,

          remainingSeconds,

          isActive: session.timer.isActive,

          isExpired: remainingSeconds <= 0,
        },

        startedAt: session.startedAt,
        completedAt: session.completedAt,
      },
    });
  } catch (error) {
    console.error("Live status error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve live status",
      },
      { status: 500 },
    );
  }
}
