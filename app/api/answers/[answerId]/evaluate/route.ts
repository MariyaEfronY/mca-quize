import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import AnswerRecord from "@/models/AnswerRecord";
import LiveSession from "@/models/LiveSession";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

import { recalculateTeamScore } from "@/lib/score-service";

type Context = {
  params: Promise<{ answerId: string }>;
};

const validOptions = ["A", "B", "C", "D"] as const;

type SelectedOption = (typeof validOptions)[number];

interface QuestionEvaluationData {
  correctOption: SelectedOption;
  marks: number;
}

function isSelectedOption(value: unknown): value is SelectedOption {
  return (
    typeof value === "string" && validOptions.some((option) => option === value)
  );
}

async function getQuestionForEvaluation(
  questionModel: string,
  questionId: mongoose.Types.ObjectId,
  eventId: mongoose.Types.ObjectId,
): Promise<QuestionEvaluationData | null> {
  const filter = {
    _id: questionId,
    eventId,
  };

  switch (questionModel) {
    case "Round1Question":
      return Round1Question.findOne(filter)
        .select("correctOption marks")
        .lean<QuestionEvaluationData>()
        .exec();

    case "Round2Question":
      return Round2Question.findOne(filter)
        .select("correctOption marks")
        .lean<QuestionEvaluationData>()
        .exec();

    case "Round3Question":
      return Round3Question.findOne(filter)
        .select("correctOption marks")
        .lean<QuestionEvaluationData>()
        .exec();

    default:
      return null;
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  try {
    await connectDB();

    const { answerId } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(answerId)) {
      return NextResponse.json(
        { success: false, message: "Invalid answer ID" },
        { status: 400 },
      );
    }

    const body: unknown = await request.json();

    const selectedOption =
      typeof body === "object" && body !== null && "selectedOption" in body
        ? body.selectedOption
        : undefined;

    if (!isSelectedOption(selectedOption)) {
      return NextResponse.json(
        {
          success: false,
          message: "Select a valid option: A, B, C or D",
        },
        { status: 400 },
      );
    }

    const answer = await AnswerRecord.findById(answerId);

    if (!answer) {
      return NextResponse.json(
        { success: false, message: "Answer record not found" },
        { status: 404 },
      );
    }

    const adminSession = await requireEventAccess(answer.eventId.toString());

    // Verify that this answer belongs to the active live session.
    const liveSession = await LiveSession.findOne({
      eventId: answer.eventId,
      roundNumber: answer.roundNumber,
    });

    if (
      !liveSession ||
      liveSession.status !== "running" ||
      liveSession.currentTeamId?.toString() !== answer.teamId.toString() ||
      liveSession.currentQuestionId?.toString() !==
        answer.questionId.toString() ||
      liveSession.questionModel !== answer.questionModel
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "This team or question is not currently active.",
        },
        { status: 409 },
      );
    }

    const question = await getQuestionForEvaluation(
      answer.questionModel,
      answer.questionId,
      answer.eventId,
    );

    if (!question) {
      return NextResponse.json(
        {
          success: false,
          message: "Question not found or invalid question model",
        },
        { status: 404 },
      );
    }

    // Prevent changing an answer after the question has been revealed.
    if (liveSession.answerRevealed) {
      return NextResponse.json(
        {
          success: false,
          message: "The answer has already been revealed.",
        },
        { status: 409 },
      );
    }

    // Automatic evaluation.
    const isCorrect = selectedOption === question.correctOption;

    const awardedMarks = isCorrect ? question.marks : 0;

    answer.selectedOption = selectedOption;
    answer.answerStatus = isCorrect ? "correct" : "wrong";
    answer.awardedMarks = awardedMarks;
    answer.evaluatedBy = new mongoose.Types.ObjectId(adminSession.adminId);
    answer.evaluatedAt = new Date();

    await answer.save();

    const updatedScore = await recalculateTeamScore(
      answer.eventId.toString(),
      answer.teamId.toString(),
    );

    return NextResponse.json({
      success: true,
      message: "Answer evaluated automatically",
      result: {
        selectedOption,
        isCorrect,
        awardedMarks,
      },
      answer,
      updatedScore,
    });
  } catch (error) {
    console.error("Automatic answer evaluation error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to evaluate answer",
      },
      { status: 500 },
    );
  }
}
