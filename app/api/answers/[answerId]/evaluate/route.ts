import { NextRequest, NextResponse } from "next/server";
import mongoose, { type Model } from "mongoose";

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

const questionModels: Record<string, Model<any>> = {
  Round1Question,
  Round2Question,
  Round3Question,
};

const validOptions = ["A", "B", "C", "D"] as const;

type SelectedOption = (typeof validOptions)[number];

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

    const body = await request.json();
    const selectedOption = body.selectedOption;

    if (!validOptions.includes(selectedOption as SelectedOption)) {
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

    const QuestionModel = questionModels[answer.questionModel];

    if (!QuestionModel) {
      return NextResponse.json(
        { success: false, message: "Invalid question model" },
        { status: 400 },
      );
    }

    const question = await QuestionModel.findOne({
      _id: answer.questionId,
      eventId: answer.eventId,
    });

    if (!question) {
      return NextResponse.json(
        { success: false, message: "Question not found" },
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
