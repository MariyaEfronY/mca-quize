import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";

import LiveSession from "@/models/LiveSession";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

import { verifyProjectorToken } from "@/lib/projector-auth";
import { parseRoundNumber } from "@/lib/round-types";
import { getRemainingSeconds } from "@/lib/live-session-service";
import { formatProjectorQuestion } from "@/lib/projector-response";

import type {
  IQuestionContent,
  IQuestionOption,
} from "@/models/QuestionCommon";

type Context = {
  params: Promise<{
    roundNumber: string;
  }>;
};

interface RawQuestion {
  _id: mongoose.Types.ObjectId;
  eventId: mongoose.Types.ObjectId;
  questionNumber: number;
  question: IQuestionContent;
  options: IQuestionOption[];
  correctOption: "A" | "B" | "C" | "D";
  expectedAnswer: string;
  marks: number;
}

async function getProjectorQuestion(
  modelName: string,
  questionId: mongoose.Types.ObjectId,
  eventId: mongoose.Types.ObjectId,
): Promise<RawQuestion | null> {
  const filter = {
    _id: questionId,
    eventId,
  };

  switch (modelName) {
    case "Round1Question":
      return Round1Question.findOne(filter).lean<RawQuestion>().exec();

    case "Round2Question":
      return Round2Question.findOne(filter).lean<RawQuestion>().exec();

    case "Round3Question":
      return Round3Question.findOne(filter).lean<RawQuestion>().exec();

    default:
      return null;
  }
}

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

    // Projector authentication.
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

    // Validate event ID before querying MongoDB.
    const eventId = String(projector.eventId);

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid projector event",
        },
        { status: 400 },
      );
    }

    const eventObjectId = new mongoose.Types.ObjectId(eventId);

    // Retrieve live session.
    const session = await LiveSession.findOne({
      eventId: eventObjectId,
      roundNumber,
    })
      .populate("currentTeamId", "teamName teamCode")
      .lean()
      .exec();

    if (!session) {
      return NextResponse.json({
        success: true,
        active: false,
        message: "Waiting for organizer to start the quiz",
      });
    }

    let question = null;

    // Retrieve current question.
    if (session.currentQuestionId) {
      const modelName = session.questionModel;

      if (!modelName) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid or missing question model",
          },
          { status: 400 },
        );
      }

      const questionId = String(session.currentQuestionId);

      if (!mongoose.Types.ObjectId.isValid(questionId)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid question ID",
          },
          { status: 400 },
        );
      }

      const rawQuestion = await getProjectorQuestion(
        modelName,
        new mongoose.Types.ObjectId(questionId),
        eventObjectId,
      );

      if (!rawQuestion) {
        return NextResponse.json(
          {
            success: false,
            message: "Question not found",
          },
          { status: 404 },
        );
      }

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
            isExpired: session.timer.isActive && remainingSeconds <= 0,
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
