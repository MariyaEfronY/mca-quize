import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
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

type RoundNumber = 1 | 2 | 3;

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

type UpdateQuestionData = z.infer<typeof updateQuestionSchema>;

// ==========================================
// SHARED EVENT / ROUND VALIDATION
// ==========================================

async function checkEventAndRound(eventId: string, roundNumber: RoundNumber) {
  await requireEventAccess(eventId);

  const event = await Event.findById(eventId).lean();

  if (!event) {
    return {
      success: false as const,
      status: 404,
      message: "Event not found.",
    };
  }

  if (event.status !== "draft") {
    return {
      success: false as const,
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
      success: false as const,
      status: 404,
      message: "Round configuration not found.",
    };
  }

  if (!["draft", "configured"].includes(round.status)) {
    return {
      success: false as const,
      status: 409,
      message: "Published rounds cannot be modified.",
    };
  }

  return {
    success: true as const,
    status: 200,
    message: "Event and round validated.",
  };
}

// ==========================================
// FIND QUESTION BY ROUND
// ==========================================

async function findQuestionByRound(
  roundNumber: RoundNumber,
  questionId: string,
  eventId: string,
) {
  const filter = {
    _id: questionId,
    eventId,
  };

  switch (roundNumber) {
    case 1:
      return Round1Question.findOne(filter).lean().exec();

    case 2:
      return Round2Question.findOne(filter).lean().exec();

    case 3:
      return Round3Question.findOne(filter).lean().exec();
  }
}

// ==========================================
// CHECK DUPLICATE QUESTION NUMBER
// ==========================================

async function hasDuplicateQuestionNumber(
  roundNumber: RoundNumber,
  questionId: string,
  eventId: string,
  questionNumber: number,
): Promise<boolean> {
  const filter = {
    eventId,
    questionNumber,
    _id: {
      $ne: new Types.ObjectId(questionId),
    },
  };

  switch (roundNumber) {
    case 1:
      return Boolean(await Round1Question.findOne(filter).lean().exec());

    case 2:
      return Boolean(await Round2Question.findOne(filter).lean().exec());

    case 3:
      return Boolean(await Round3Question.findOne(filter).lean().exec());
  }
}

// ==========================================
// UPDATE QUESTION BY ROUND
// ==========================================

async function updateQuestionByRound(
  roundNumber: RoundNumber,
  questionId: string,
  data: UpdateQuestionData,
) {
  const filter = {
    _id: questionId,
    eventId: data.eventId,
  };

  switch (roundNumber) {
    case 1: {
      const question = await Round1Question.findOne(filter);

      if (!question) return null;

      question.questionNumber = data.questionNumber;
      question.question = data.question as IQuestionContent;
      question.options = data.options as IQuestionOption[];
      question.correctOption = data.correctOption;
      question.expectedAnswer = data.expectedAnswer;
      question.marks = data.marks;
      question.status = data.status;

      await question.save();

      return question;
    }

    case 2: {
      const question = await Round2Question.findOne(filter);

      if (!question) return null;

      question.questionNumber = data.questionNumber;
      question.question = data.question as IQuestionContent;
      question.options = data.options as IQuestionOption[];
      question.correctOption = data.correctOption;
      question.expectedAnswer = data.expectedAnswer;
      question.marks = data.marks;
      question.status = data.status;

      await question.save();

      return question;
    }

    case 3: {
      const question = await Round3Question.findOne(filter);

      if (!question) return null;

      question.questionNumber = data.questionNumber;
      question.question = data.question as IQuestionContent;
      question.options = data.options as IQuestionOption[];
      question.correctOption = data.correctOption;
      question.expectedAnswer = data.expectedAnswer;
      question.marks = data.marks;
      question.status = data.status;

      await question.save();

      return question;
    }
  }
}

// ==========================================
// ARCHIVE QUESTION BY ROUND
// ==========================================

async function archiveQuestionByRound(
  roundNumber: RoundNumber,
  questionId: string,
  eventId: string,
) {
  const filter = {
    _id: questionId,
    eventId,
  };

  const update = {
    $set: {
      status: "archived" as const,
    },
  };

  const options = {
    new: true,
    runValidators: true,
  };

  switch (roundNumber) {
    case 1:
      return Round1Question.findOneAndUpdate(filter, update, options).exec();

    case 2:
      return Round2Question.findOneAndUpdate(filter, update, options).exec();

    case 3:
      return Round3Question.findOneAndUpdate(filter, update, options).exec();
  }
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

    const question = await findQuestionByRound(
      roundNumber,
      questionId,
      eventId,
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

    const body: unknown = await request.json();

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

    const duplicateQuestion = await hasDuplicateQuestionNumber(
      data.roundNumber,
      questionId,
      data.eventId,
      data.questionNumber,
    );

    if (duplicateQuestion) {
      return NextResponse.json(
        {
          success: false,
          message: `Question number ${data.questionNumber} already exists.`,
        },
        { status: 409 },
      );
    }

    const existingQuestion = await updateQuestionByRound(
      data.roundNumber,
      questionId,
      data,
    );

    if (!existingQuestion) {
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

    const question = await archiveQuestionByRound(
      roundNumber,
      questionId,
      eventId,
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
