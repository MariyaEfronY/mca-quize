import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";

import LiveSession from "@/models/LiveSession";

import {
  getTeamAssignment,
  getRoundConfiguration,
  getQuestionModel,
} from "@/lib/live-session-service";

type Context = {
  params: Promise<{
    roundNumber: string;
  }>;
};

export async function POST(request: NextRequest, context: Context) {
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
    const { eventId, teamId } = body;

    if (
      !eventId ||
      !teamId ||
      !mongoose.Types.ObjectId.isValid(eventId) ||
      !mongoose.Types.ObjectId.isValid(teamId)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request data",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const config = await getRoundConfiguration(eventId, roundNumber);

    const assignment = await getTeamAssignment(eventId, teamId, roundNumber);

    if (!assignment.questions.length) {
      return NextResponse.json(
        {
          success: false,
          message: "Team has no assigned questions",
        },
        { status: 400 },
      );
    }

    const firstQuestion = assignment.questions[0];

    const questionModel = getQuestionModel(roundNumber);

    const durationSeconds =
      roundNumber === 2
        ? config.settings.teamTimeLimitSeconds || 60
        : config.settings.teamTimeLimitSeconds || 0;

    const now = new Date();

    const liveSession = await LiveSession.findOneAndUpdate(
      {
        eventId,
        roundNumber,
      },
      {
        $set: {
          eventId,
          roundNumber,

          currentTeamId: teamId,
          currentQuestionId: firstQuestion.questionId,
          questionModel,

          currentQuestionSequence: 1,

          status: "running",
          answerRevealed: false,

          timer: {
            durationSeconds,
            startedAt: now,
            pausedAt: null,
            totalPausedSeconds: 0,
            isActive: durationSeconds > 0,
          },

          startedAt: now,
          completedAt: null,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      },
    );

    return NextResponse.json({
      success: true,
      message: "Team quiz started",
      liveSession,
    });
  } catch (error) {
    console.error("Start live session error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to start live session",
      },
      { status: 500 },
    );
  }
}
