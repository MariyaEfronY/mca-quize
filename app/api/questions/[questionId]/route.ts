import { NextRequest, NextResponse } from "next/server";
import { Types, type Model } from "mongoose";
import { z } from "zod";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

import { mediaSchema } from "@/lib/validators";
import { parseRoundNumber } from "@/lib/round-types";

import {
  isValidContent,
  validateFourOptions,
  type IQuestionContent,
  type IQuestionOption,
} from "@/models/QuestionCommon";

export const runtime = "nodejs";

// ==========================================
// ROUTE TYPES
// ==========================================

type RouteContext = {
  params: Promise<{
    questionId: string;
  }>;
};

// ==========================================
// QUESTION MODELS
// ==========================================

const questionModels: Record<number, Model<any>> = {
  1: Round1Question,
  2: Round2Question,
  3: Round3Question,
};

function getQuestionModel(roundNumber: number): Model<any> | null {
  return questionModels[roundNumber] ?? null;
}

// ==========================================
// CONTENT VALIDATION
// ==========================================

const questionContentSchema = z
  .object({
    type: z.enum(["text", "image", "text_image"]),

    text: z.string().max(2000).optional().default(""),

    image: mediaSchema.nullable().optional().default(null),
  })
  .superRefine((content, ctx) => {
    if (!isValidContent(content as IQuestionContent)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid question content. Check text and image.",
      });
    }
  });

// ==========================================
// OPTION VALIDATION
// ==========================================

const questionOptionSchema = z.object({
  optionKey: z.enum(["A", "B", "C", "D"]),

  type: z.enum(["text", "image", "text_image"]),

  text: z.string().max(2000).optional().default(""),

  image: mediaSchema.nullable().optional().default(null),
});

const questionOptionsSchema = z
  .array(questionOptionSchema)
  .length(4)
  .superRefine((options, ctx) => {
    if (!validateFourOptions(options as IQuestionOption[])) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Exactly four valid options A, B, C and D are required.",
      });
    }
  });

// ==========================================
// UPDATE QUESTION VALIDATION
// ==========================================

const updateQuestionSchema = z
  .object({
    eventId: z.string().regex(/^[0-9a-fA-F]{24}$/),

    roundNumber: z.union([z.literal(1), z.literal(2), z.literal(3)]),

    questionNumber: z.number().int().positive(),

    question: questionContentSchema,

    options: questionOptionsSchema,

    correctOption: z.enum(["A", "B", "C", "D"]),

    expectedAnswer: z.string().trim().min(1).max(1000),

    marks: z.number().min(0),

    status: z.enum(["draft", "active", "archived"]),
  })
  .strict();

// ==========================================
// SHARED EVENT / ROUND VALIDATION
// ==========================================

async function checkEventAndRound(eventId: string, roundNumber: number) {
  await requireEventAccess(eventId);

  const event = await Event.findById(eventId).lean();

  if (!event) {
    return {
      success: false,
      status: 404,
      message: "Event not found.",
    };
  }

  if (event.status !== "draft") {
    return {
      success: false,
      status: 409,
      message: "Event is not editable.",
    };
  }

  const round = await RoundConfig.findOne({
    eventId,
    roundNumber,
  }).lean();

  if (!round) {
    return {
      success: false,
      status: 404,
      message: "Round configuration not found.",
    };
  }

  if (!["draft", "configured"].includes(round.status)) {
    return {
      success: false,
      status: 409,
      message: "Published rounds cannot be modified.",
    };
  }

  return {
    success: true,
    status: 200,
    message: "Event and round validated.",
  };
}

// ==========================================
// GET SINGLE QUESTION
// ==========================================

export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    await connectDB();

    const { questionId } = await params;

    if (!Types.ObjectId.isValid(questionId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid question ID.",
        },
        { status: 400 },
      );
    }

    const eventId = request.nextUrl.searchParams.get("eventId");

    const rawRoundNumber = request.nextUrl.searchParams.get("roundNumber");

    const roundNumber = rawRoundNumber
      ? parseRoundNumber(rawRoundNumber)
      : null;

    if (!eventId || !Types.ObjectId.isValid(eventId) || roundNumber === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid event ID or round number.",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const QuestionModel = getQuestionModel(roundNumber);

    if (!QuestionModel) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number.",
        },
        { status: 400 },
      );
    }

    const question = await QuestionModel.findOne({
      _id: questionId,
      eventId,
    }).lean();

    if (!question) {
      return NextResponse.json(
        {
          success: false,
          message: "Question not found.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Question retrieved successfully.",
        question,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Get single question error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to retrieve question.",
      },
      { status: 500 },
    );
  }
}

// ==========================================
// UPDATE QUESTION
// ==========================================

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    await connectDB();

    const { questionId } = await params;

    if (!Types.ObjectId.isValid(questionId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid question ID.",
        },
        { status: 400 },
      );
    }

    // Parse request body.

    const body = await request.json();

    // Validate nested question structure.

    const validation = updateQuestionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Question validation failed.",
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    // Verify event access and edit permissions.

    const permission = await checkEventAndRound(data.eventId, data.roundNumber);

    if (!permission.success) {
      return NextResponse.json(
        {
          success: false,
          message: permission.message,
        },
        { status: permission.status },
      );
    }

    // Select round-specific collection.

    const QuestionModel = getQuestionModel(data.roundNumber);

    if (!QuestionModel) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number.",
        },
        { status: 400 },
      );
    }

    // Find existing question.

    const existingQuestion = await QuestionModel.findOne({
      _id: questionId,
      eventId: data.eventId,
    });

    if (!existingQuestion) {
      return NextResponse.json(
        {
          success: false,
          message: "Question not found.",
        },
        { status: 404 },
      );
    }

    // Check duplicate question number.

    const duplicateQuestion = await QuestionModel.findOne({
      eventId: data.eventId,
      questionNumber: data.questionNumber,
      _id: {
        $ne: new Types.ObjectId(questionId),
      },
    }).lean();

    if (duplicateQuestion) {
      return NextResponse.json(
        {
          success: false,
          message: `Question number ${data.questionNumber} already exists.`,
        },
        { status: 409 },
      );
    }

    // Update nested question data.

    existingQuestion.questionNumber = data.questionNumber;

    existingQuestion.question = data.question;

    existingQuestion.options = data.options;

    existingQuestion.correctOption = data.correctOption;

    existingQuestion.expectedAnswer = data.expectedAnswer;

    existingQuestion.marks = data.marks;

    existingQuestion.status = data.status;

    // Save with Mongoose schema validation.

    await existingQuestion.save();

    return NextResponse.json(
      {
        success: true,
        message: "Question updated successfully.",
        question: existingQuestion,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Update question error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Unable to update question.",
      },
      { status: 500 },
    );
  }
}

// ==========================================
// ARCHIVE QUESTION
// ==========================================

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    await connectDB();

    const { questionId } = await params;

    if (!Types.ObjectId.isValid(questionId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid question ID.",
        },
        { status: 400 },
      );
    }

    const eventId = request.nextUrl.searchParams.get("eventId");

    const rawRoundNumber = request.nextUrl.searchParams.get("roundNumber");

    const roundNumber = rawRoundNumber
      ? parseRoundNumber(rawRoundNumber)
      : null;

    if (!eventId || !Types.ObjectId.isValid(eventId) || roundNumber === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid event ID or round number.",
        },
        { status: 400 },
      );
    }

    // Verify event and round permissions.

    const permission = await checkEventAndRound(eventId, roundNumber);

    if (!permission.success) {
      return NextResponse.json(
        {
          success: false,
          message: permission.message,
        },
        { status: permission.status },
      );
    }

    const QuestionModel = getQuestionModel(roundNumber);

    if (!QuestionModel) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number.",
        },
        { status: 400 },
      );
    }

    // Archive instead of permanently deleting.

    const question = await QuestionModel.findOneAndUpdate(
      {
        _id: questionId,
        eventId,
      },
      {
        $set: {
          status: "archived",
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!question) {
      return NextResponse.json(
        {
          success: false,
          message: "Question not found.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Question archived successfully.",
        question,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Archive question error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to archive question.",
      },
      { status: 500 },
    );
  }
}
