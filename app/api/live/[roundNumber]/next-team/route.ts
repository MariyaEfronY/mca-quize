import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";

import LiveSession from "@/models/LiveSession";
import TeamAssignment from "@/models/TeamAssignment";
import RoundConfig from "@/models/RoundConfig";
import Team from "@/models/Team";

import { getQuestionModel } from "@/lib/live-session-service";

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
          message: "Invalid parameters",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const existingSession = await LiveSession.findOne({
      eventId,
      roundNumber,
    });

    if (existingSession && existingSession.status === "running") {
      return NextResponse.json(
        {
          success: false,
          message: "Complete or stop the current team session first",
        },
        { status: 409 },
      );
    }

    const team = await Team.findOne({
      _id: teamId,
      eventId,
      status: "active",
    });

    if (!team) {
      return NextResponse.json(
        {
          success: false,
          message: "Active team not found",
        },
        { status: 404 },
      );
    }

    const assignment = await TeamAssignment.findOne({
      eventId,
      teamId,
      roundNumber,
      status: "locked",
    });

    if (!assignment || assignment.questions.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Locked team assignment not found",
        },
        { status: 404 },
      );
    }

    const config = await RoundConfig.findOne({
      eventId,
      roundNumber,
      status: "published",
    });

    if (!config) {
      return NextResponse.json(
        {
          success: false,
          message: "Round is not published",
        },
        { status: 400 },
      );
    }

    const firstQuestion = assignment.questions[0];

    const durationSeconds =
      roundNumber === 2
        ? config.settings.teamTimeLimitSeconds || 60
        : config.settings.teamTimeLimitSeconds || 0;

    const now = new Date();

    const session = await LiveSession.findOneAndUpdate(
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

          questionModel: getQuestionModel(roundNumber),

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
        new: true,
        upsert: true,
        runValidators: true,
      },
    );

    return NextResponse.json({
      success: true,
      message: "Next team started successfully",
      session,
    });
  } catch (error) {
    console.error("Next team error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to start next team",
      },
      { status: 500 },
    );
  }
}
