import { NextRequest, NextResponse } from "next/server";
import type { Model } from "mongoose";

import connectDB from "@/lib/mongodb";

import LiveSession from "@/models/LiveSession";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

import { verifyProjectorToken } from "@/lib/projector-auth";

import { parseRoundNumber } from "@/lib/round-types";

import { getRemainingSeconds } from "@/lib/live-session-service";

import { formatProjectorQuestion } from "@/lib/projector-response";

type Context = {
  params: Promise<{
    roundNumber: string;
  }>;
};

// Common Mongoose model type.
const questionModels: Record<string, Model<any>> = {
  Round1Question,
  Round2Question,
  Round3Question,
};

export async function GET(request: NextRequest, context: Context) {
  try {
    await connectDB();

    const { roundNumber: rawRound } = await context.params;

    const roundNumber = parseRoundNumber(rawRound);

    if (roundNumber === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number",
        },
        { status: 400 },
      );
    }

    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          message: "Projector authentication required",
        },
        { status: 401 },
      );
    }

    const token = authorization.slice(7);

    const projector = await verifyProjectorToken(token);

    if (!projector || projector.roundNumber !== roundNumber) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid projector access",
        },
        { status: 401 },
      );
    }

    const session = await LiveSession.findOne({
      eventId: projector.eventId,
      roundNumber,
    })
      .populate("currentTeamId", "teamName teamCode")
      .lean();

    if (!session) {
      return NextResponse.json({
        success: true,
        active: false,
        message: "Waiting for organizer to start the quiz",
      });
    }

    let question = null;

    if (session.currentQuestionId) {
      const modelName = session.questionModel;

      if (!modelName || !questionModels[modelName]) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid or missing question model",
          },
          { status: 400 },
        );
      }

      const QuestionModel = questionModels[modelName];

      if (!QuestionModel) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid question model",
          },
          { status: 400 },
        );
      }

      const rawQuestion = await QuestionModel.findOne({
        _id: session.currentQuestionId,
        eventId: projector.eventId,
      }).lean();

      question = formatProjectorQuestion(
        rawQuestion,
        roundNumber,
        session.answerRevealed,
      );
    }

    const remainingSeconds = getRemainingSeconds(session.timer);

    return NextResponse.json(
      {
        success: true,

        active: true,

        session: {
          roundNumber: session.roundNumber,

          team: session.currentTeamId,

          status: session.status,

          currentQuestionSequence: session.currentQuestionSequence,

          answerRevealed: session.answerRevealed,

          timer: {
            durationSeconds: session.timer.durationSeconds,

            remainingSeconds,

            isActive: session.timer.isActive,

            isExpired: remainingSeconds <= 0,
          },
        },

        question,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      },
    );
  } catch (error) {
    console.error("Projector live API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve projector state",
      },
      { status: 500 },
    );
  }
}
