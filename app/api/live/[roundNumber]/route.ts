import { NextRequest, NextResponse } from "next/server";
import mongoose, { Model } from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import LiveSession, { LiveQuestionModel } from "@/models/LiveSession";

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

interface ProjectorQuestion {
  _id: string;
  questionNumber: number;
  questionType: string;
  text?: string;
  media?: unknown;
  options?: unknown;
  marks: number;

  // Only populated after organizer reveals the answer.
  correctOption?: string;
  expectedAnswer?: string;
}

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

    const session = await LiveSession.findOne({
      eventId,
      roundNumber,
    })
      .populate("currentTeamId", "teamName teamCode")
      .lean();

    if (!session) {
      return NextResponse.json({
        success: true,
        live: false,
        message: "No active live session",
      });
    }

    let question: ProjectorQuestion | null = null;

    if (session.currentQuestionId && session.questionModel) {
      const Model = questionModels[session.questionModel];

      if (Model) {
        const rawQuestion = await Model.findOne({
          _id: session.currentQuestionId,
          eventId,
        }).lean();

        if (rawQuestion) {
          const q = rawQuestion as any;

          question = {
            _id: String(q._id),
            questionNumber: q.questionNumber,
            questionType: q.questionType,
            text: q.text,
            media: q.media,
            marks: q.marks,
          };

          // Round 1: Visual quiz
          if (roundNumber === 1) {
            question.options = q.options;

            if (session.answerRevealed) {
              question.correctOption = q.correctOption;
            }
          }

          // Round 2: Rapid fire
          else if (roundNumber === 2) {
            if (session.answerRevealed) {
              question.expectedAnswer = q.expectedAnswer;
            }
          }

          // Round 3: Flexible question format
          else if (roundNumber === 3) {
            question.options = q.options;

            if (session.answerRevealed) {
              question.expectedAnswer = q.expectedAnswer;
            }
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
