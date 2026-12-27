import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type OptionKey = "A" | "B" | "C" | "D";
type RoundNumber = 1 | 2 | 3;

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

// ==========================================
// IMPORT VALIDATION
// ==========================================

const importOptionSchema = z.object({
  optionKey: z.enum(["A", "B", "C", "D"]),
  type: z.literal("text"),
  text: z.string().trim().min(1).max(2000),
  image: z.null(),
});

const importQuestionSchema = z
  .object({
    questionNumber: z.number().int().positive(),

    question: z.object({
      type: z.literal("text"),
      text: z.string().trim().min(1).max(2000),
      image: z.null(),
    }),

    options: z.array(importOptionSchema).length(4),

    correctOption: z.enum(["A", "B", "C", "D"]),

    expectedAnswer: z.string().trim().min(1).max(1000),

    marks: z.number().finite().min(0),

    status: z.literal("draft").optional(),
  })
  .superRefine((question, ctx) => {
    const optionKeys = question.options.map((option) => option.optionKey);

    if (
      new Set(optionKeys).size !== 4 ||
      !OPTION_KEYS.every((key) => optionKeys.includes(key))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Options A, B, C and D are required exactly once.",
      });
    }
  });

const importRequestSchema = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/),

  roundNumber: z.union([z.literal(1), z.literal(2), z.literal(3)]),

  questions: z.array(importQuestionSchema).min(1).max(500),
});

type ImportQuestion = z.infer<typeof importQuestionSchema>;

// ==========================================
// VALIDATION HELPER
// ==========================================

function validateQuestions(questions: unknown[]) {
  const validationErrors: {
    row: number;
    errors: string[];
  }[] = [];

  const validQuestions: ImportQuestion[] = [];

  questions.forEach((question, index) => {
    const result = importQuestionSchema.safeParse(question);

    if (!result.success) {
      validationErrors.push({
        row: index + 1,
        errors: result.error.issues.map((issue) => {
          const field = issue.path.join(".");
          return field ? `${field}: ${issue.message}` : issue.message;
        }),
      });
    } else {
      validQuestions.push(result.data);
    }
  });

  return {
    validQuestions,
    validationErrors,
  };
}

// ==========================================
// FIND EXISTING QUESTION NUMBERS
// ==========================================

async function findExistingQuestionNumbers(
  roundNumber: RoundNumber,
  eventId: string,
  questionNumbers: number[],
): Promise<number[]> {
  const filter = {
    eventId,
    questionNumber: {
      $in: questionNumbers,
    },
  };

  switch (roundNumber) {
    case 1: {
      const existing = await Round1Question.find(filter)
        .select("questionNumber")
        .lean()
        .exec();

      return existing.map((question) => question.questionNumber);
    }

    case 2: {
      const existing = await Round2Question.find(filter)
        .select("questionNumber")
        .lean()
        .exec();

      return existing.map((question) => question.questionNumber);
    }

    case 3: {
      const existing = await Round3Question.find(filter)
        .select("questionNumber")
        .lean()
        .exec();

      return existing.map((question) => question.questionNumber);
    }
  }
}

// ==========================================
// INSERT ROUND QUESTIONS
// ==========================================

async function insertRoundQuestions(
  roundNumber: RoundNumber,
  documents: {
    eventId: mongoose.Types.ObjectId;
    roundConfigId: mongoose.Types.ObjectId;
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
    status: "draft";
  }[],
) {
  switch (roundNumber) {
    case 1:
      return Round1Question.insertMany(documents, {
        ordered: true,
      });

    case 2:
      return Round2Question.insertMany(documents, {
        ordered: true,
      });

    case 3:
      return Round3Question.insertMany(documents, {
        ordered: true,
      });
  }
}

// ==========================================
// ERROR HELPERS
// ==========================================

function getErrorCode(error: unknown): number | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "number"
  ) {
    return error.code;
  }

  return undefined;
}

// ==========================================
// IMPORT QUESTIONS API
// ==========================================

export async function POST(request: NextRequest) {
  try {
    // 1. Parse request body.
    const body: unknown = await request.json();

    const validation = importRequestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid import data.",
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const { eventId, roundNumber, questions } = validation.data;

    // 2. Authenticate and authorize event access.
    await requireEventAccess(eventId);

    // 3. Connect database.
    await connectDB();

    // 4. Check event status.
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

    // 5. Find selected round configuration.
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

    // 6. Validate every question.
    const { validQuestions, validationErrors } = validateQuestions(questions);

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

    // 7. Check duplicate question numbers in the uploaded file.
    const questionNumbers = validQuestions.map(
      (question) => question.questionNumber,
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

    // 8. Check existing questions in the selected collection.
    const existingQuestionNumbers = await findExistingQuestionNumbers(
      roundNumber,
      eventId,
      questionNumbers,
    );

    if (existingQuestionNumbers.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Some question numbers already exist.",
          duplicateQuestionNumbers: existingQuestionNumbers,
        },
        { status: 409 },
      );
    }

    // 9. Prepare standardized documents.
    const documents = validQuestions.map((question) => ({
      eventId: new mongoose.Types.ObjectId(eventId),

      roundConfigId: roundConfig._id,

      questionNumber: question.questionNumber,

      question: {
        type: "text" as const,
        text: question.question.text,
        image: null,
      },

      options: OPTION_KEYS.map((key) => {
        const option = question.options.find((item) => item.optionKey === key);

        if (!option) {
          throw new Error(`Missing option ${key}.`);
        }

        return {
          optionKey: key,
          type: "text" as const,
          text: option.text,
          image: null,
        };
      }),

      correctOption: question.correctOption,

      expectedAnswer: question.expectedAnswer,

      marks: question.marks,

      status: "draft" as const,
    }));

    // 10. Insert into the selected round collection.
    const insertedQuestions = await insertRoundQuestions(
      roundNumber,
      documents,
    );

    return NextResponse.json(
      {
        success: true,
        message: `Successfully imported ${insertedQuestions.length} questions into Round ${roundNumber}.`,
        roundNumber,
        importedCount: insertedQuestions.length,
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("Excel question import error:", error);

    const errorMessage = error instanceof Error ? error.message : "";

    if (errorMessage === "UNAUTHORIZED") {
      return NextResponse.json(
        {
          success: false,
          message: "Please log in as an administrator.",
        },
        { status: 401 },
      );
    }

    if (errorMessage === "FORBIDDEN" || errorMessage === "INVALID_EVENT_ID") {
      return NextResponse.json(
        {
          success: false,
          message: "You do not have access to this event.",
        },
        { status: 403 },
      );
    }

    if (getErrorCode(error) === 11000) {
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
