import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

import type { Model } from "mongoose";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type OptionKey = "A" | "B" | "C" | "D";

interface ImportQuestion {
  questionNumber: number;
  question: {
    type: "text";
    text: string;
    image: null;
  };
  options: {
    optionKey: OptionKey;
    type: "text";
    text: string;
    image: null;
  }[];
  correctOption: OptionKey;
  expectedAnswer: string;
  marks: number;
  status?: "draft";
}

const questionModels: Record<number, Model<any>> = {
  1: Round1Question,
  2: Round2Question,
  3: Round3Question,
};

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

function validateQuestion(question: ImportQuestion): string[] {
  const errors: string[] = [];

  if (
    !Number.isInteger(question.questionNumber) ||
    question.questionNumber < 1
  ) {
    errors.push("Invalid question number.");
  }

  if (
    !question.question ||
    question.question.type !== "text" ||
    typeof question.question.text !== "string" ||
    !question.question.text.trim() ||
    question.question.image !== null
  ) {
    errors.push("Question must contain text only.");
  }

  if (!Array.isArray(question.options) || question.options.length !== 4) {
    errors.push("Exactly four options are required.");
  } else {
    const optionKeys = question.options.map((option) => option.optionKey);

    if (
      new Set(optionKeys).size !== 4 ||
      !OPTION_KEYS.every((key) => optionKeys.includes(key))
    ) {
      errors.push("Options A, B, C and D are required.");
    }

    for (const option of question.options) {
      if (
        option.type !== "text" ||
        typeof option.text !== "string" ||
        !option.text.trim() ||
        option.image !== null
      ) {
        errors.push(`Option ${option.optionKey} must contain text only.`);
      }
    }
  }

  if (!OPTION_KEYS.includes(question.correctOption)) {
    errors.push("Invalid correct option.");
  }

  if (
    typeof question.expectedAnswer !== "string" ||
    !question.expectedAnswer.trim()
  ) {
    errors.push("Expected answer is required.");
  }

  if (
    typeof question.marks !== "number" ||
    !Number.isFinite(question.marks) ||
    question.marks < 0
  ) {
    errors.push("Marks must be zero or greater.");
  }

  return errors;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // 1. Validate event ID.
    const { eventId, roundNumber, questions } = body;

    if (
      typeof eventId !== "string" ||
      !mongoose.Types.ObjectId.isValid(eventId)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid event ID.",
        },
        { status: 400 },
      );
    }

    // 2. Validate selected round.
    if (!Number.isInteger(roundNumber) || ![1, 2, 3].includes(roundNumber)) {
      return NextResponse.json(
        {
          success: false,
          message: "Round number must be 1, 2 or 3.",
        },
        { status: 400 },
      );
    }

    // 3. Validate question count.
    if (
      !Array.isArray(questions) ||
      questions.length === 0 ||
      questions.length > 500
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Import between 1 and 500 questions.",
        },
        { status: 400 },
      );
    }

    // 4. Authenticate and authorize event access.
    await requireEventAccess(eventId);

    // 5. Connect database.
    await connectDB();

    // 6. Check event status.
    const event = await Event.findById(eventId);

    if (!event || event.status !== "draft") {
      return NextResponse.json(
        {
          success: false,
          message: "Event is not accepting question changes.",
        },
        { status: 409 },
      );
    }

    // 7. Find selected round configuration.
    const roundConfig = await RoundConfig.findOne({
      eventId,
      roundNumber,
    });

    if (!roundConfig || !["draft", "configured"].includes(roundConfig.status)) {
      return NextResponse.json(
        {
          success: false,
          message: `Round ${roundNumber} is not editable.`,
        },
        { status: 409 },
      );
    }

    // 8. Select the correct MongoDB collection.
    const QuestionModel = questionModels[roundNumber];

    if (!QuestionModel) {
      return NextResponse.json(
        {
          success: false,
          message: "Question model not found.",
        },
        { status: 400 },
      );
    }

    // 9. Validate every question.
    const validationErrors: {
      row: number;
      errors: string[];
    }[] = [];

    for (let index = 0; index < questions.length; index++) {
      const errors = validateQuestion(questions[index]);

      if (errors.length > 0) {
        validationErrors.push({
          row: index + 1,
          errors,
        });
      }
    }

    if (validationErrors.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Some questions contain invalid data.",
          validationErrors,
        },
        { status: 400 },
      );
    }

    // 10. Check duplicate question numbers in the uploaded file.
    const questionNumbers = questions.map(
      (question: ImportQuestion) => question.questionNumber,
    );

    if (new Set(questionNumbers).size !== questionNumbers.length) {
      return NextResponse.json(
        {
          success: false,
          message: "Duplicate question numbers found in the Excel file.",
        },
        { status: 409 },
      );
    }

    // 11. Check existing questions in the selected collection.
    const existingQuestions = await QuestionModel.find({
      eventId,
      questionNumber: {
        $in: questionNumbers,
      },
    })
      .select("questionNumber")
      .lean();

    if (existingQuestions.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Some question numbers already exist.",
          duplicateQuestionNumbers: existingQuestions.map(
            (question) => question.questionNumber,
          ),
        },
        { status: 409 },
      );
    }

    // 12. Prepare standardized documents.
    const documents = questions.map((question: ImportQuestion) => ({
      eventId: new mongoose.Types.ObjectId(eventId),
      roundConfigId: roundConfig._id,
      questionNumber: question.questionNumber,

      question: {
        type: "text",
        text: question.question.text.trim(),
        image: null,
      },

      options: OPTION_KEYS.map((key) => {
        const option = question.options.find((item) => item.optionKey === key)!;

        return {
          optionKey: key,
          type: "text",
          text: option.text.trim(),
          image: null,
        };
      }),

      correctOption: question.correctOption,
      expectedAnswer: question.expectedAnswer.trim(),
      marks: question.marks,
      status: "draft",
    }));

    // 13. Insert into the selected round collection.
    const insertedQuestions = await QuestionModel.insertMany(documents, {
      ordered: true,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Successfully imported ${insertedQuestions.length} questions into Round ${roundNumber}.`,
        roundNumber,
        collection: QuestionModel.collection.name,
        importedCount: insertedQuestions.length,
      },
      { status: 201 },
    );
  } catch (error: any) {
    console.error("Excel question import error:", error);

    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Please log in as an administrator." },
        { status: 401 },
      );
    }

    if (error.message === "FORBIDDEN" || error.message === "INVALID_EVENT_ID") {
      return NextResponse.json(
        { success: false, message: "You do not have access to this event." },
        { status: 403 },
      );
    }

    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message: "A question number already exists.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Unable to import questions.",
      },
      { status: 500 },
    );
  }
}
