import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import LiveSession from "@/models/LiveSession";

import { getRemainingSeconds } from "@/lib/live-session-service";
import { parseRoundNumber } from "@/lib/round-types";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

type Context = {
  params: Promise<{
    roundNumber: string;
  }>;
};

interface QuestionMediaRecord {
  s3Key: string;
  contentType: string;
  fileName: string;
  fileSize: number;
}

interface QuestionContentRecord {
  type: "text" | "image" | "text_image";
  text?: string;
  image?: QuestionMediaRecord | null;
}

interface QuestionOptionRecord extends QuestionContentRecord {
  optionKey: "A" | "B" | "C" | "D";
}

interface LiveQuestionRecord {
  _id: mongoose.Types.ObjectId;
  questionNumber: number;
  question: QuestionContentRecord;
  options: QuestionOptionRecord[];
  correctOption?: "A" | "B" | "C" | "D";
  expectedAnswer?: string;
  marks: number;
}

interface ProjectorOption {
  label: string;
  type: "text" | "image" | "text_image";
  text: string | null;
  media: QuestionMediaRecord | null;
}

interface ProjectorQuestion {
  _id: string;
  questionNumber: number;
  questionType: "text" | "image" | "text_image";
  text: string | null;
  media: QuestionMediaRecord | null;
  options?: ProjectorOption[];
  marks: number;
  correctOption?: string;
  expectedAnswer?: string;
}

async function getLiveQuestion(
  modelName: string,
  questionId: mongoose.Types.ObjectId,
  eventId: mongoose.Types.ObjectId,
): Promise<LiveQuestionRecord | null> {
  const filter = {
    _id: questionId,
    eventId,
  };

  switch (modelName) {
    case "Round1Question":
      return Round1Question.findOne(filter).lean<LiveQuestionRecord>().exec();

    case "Round2Question":
      return Round2Question.findOne(filter).lean<LiveQuestionRecord>().exec();

    case "Round3Question":
      return Round3Question.findOne(filter).lean<LiveQuestionRecord>().exec();

    default:
      return null;
  }
}

function formatQuestionContent(content: QuestionContentRecord): {
  questionType: QuestionContentRecord["type"];
  text: string | null;
  media: QuestionMediaRecord | null;
} {
  return {
    questionType: content.type,
    text: content.text ?? null,
    media: content.image ?? null,
  };
}

function formatOptions(options: QuestionOptionRecord[]): ProjectorOption[] {
  return options.map((option) => ({
    label: option.optionKey,
    type: option.type,
    text: option.text ?? null,
    media: option.image ?? null,
  }));
}

export async function GET(request: NextRequest, context: Context) {
  try {
    await connectDB();

    const { roundNumber: rawRound } = await context.params;
    const roundNumber = parseRoundNumber(rawRound);

    const eventId = new URL(request.url).searchParams.get("eventId");

    if (!eventId || !mongoose.Types.ObjectId.isValid(eventId) || !roundNumber) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid parameters",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const eventObjectId = new mongoose.Types.ObjectId(eventId);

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
        live: false,
        message: "No active live session",
      });
    }

    let question: ProjectorQuestion | null = null;

    if (session.currentQuestionId && session.questionModel) {
      const rawQuestion = await getLiveQuestion(
        session.questionModel,
        new mongoose.Types.ObjectId(String(session.currentQuestionId)),
        eventObjectId,
      );

      if (rawQuestion) {
        const content = formatQuestionContent(rawQuestion.question);

        question = {
          _id: String(rawQuestion._id),
          questionNumber: rawQuestion.questionNumber,
          questionType: content.questionType,
          text: content.text,
          media: content.media,
          marks: rawQuestion.marks,
        };

        if (roundNumber === 1) {
          question.options = formatOptions(rawQuestion.options);

          if (session.answerRevealed) {
            question.correctOption = rawQuestion.correctOption;
          }
        } else if (roundNumber === 2) {
          if (session.answerRevealed) {
            question.expectedAnswer = rawQuestion.expectedAnswer;
          }
        } else if (roundNumber === 3) {
          question.options = formatOptions(rawQuestion.options);

          if (session.answerRevealed) {
            question.expectedAnswer = rawQuestion.expectedAnswer;
          }
        }
      }
    }

    const remainingSeconds = getRemainingSeconds(session.timer);

    return NextResponse.json({
      success: true,
      live: true,

      session: {
        eventId: session.eventId,
        roundNumber: session.roundNumber,
        currentTeam: session.currentTeamId,
        currentQuestionSequence: session.currentQuestionSequence,
        status: session.status,
        answerRevealed: session.answerRevealed,

        timer: {
          durationSeconds: session.timer.durationSeconds,
          remainingSeconds,
          isActive: session.timer.isActive,
          isExpired: session.timer.isActive && remainingSeconds <= 0,
        },
      },

      question,
    });
  } catch (error) {
    console.error("Get live session error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve live session",
      },
      { status: 500 },
    );
  }
}
