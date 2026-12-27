import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RoundNumber = 1 | 2 | 3;

const querySchema = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/),

  roundNumber: z.coerce.number().int().min(1).max(3),

  status: z.enum(["draft", "active", "archived"]).optional(),

  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(20),
});

// ==========================================
// QUESTION QUERY HELPER
// ==========================================

async function getQuestions(
  roundNumber: RoundNumber,
  eventId: string,
  status: "draft" | "active" | "archived" | undefined,
  page: number,
  limit: number,
) {
  const filter = {
    eventId,
    ...(status ? { status } : {}),
  };

  const skip = (page - 1) * limit;

  switch (roundNumber) {
    case 1: {
      const [questions, total] = await Promise.all([
        Round1Question.find(filter)
          .sort({ questionNumber: 1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),

        Round1Question.countDocuments(filter).exec(),
      ]);

      return { questions, total };
    }

    case 2: {
      const [questions, total] = await Promise.all([
        Round2Question.find(filter)
          .sort({ questionNumber: 1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),

        Round2Question.countDocuments(filter).exec(),
      ]);

      return { questions, total };
    }

    case 3: {
      const [questions, total] = await Promise.all([
        Round3Question.find(filter)
          .sort({ questionNumber: 1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),

        Round3Question.countDocuments(filter).exec(),
      ]);

      return { questions, total };
    }
  }
}

// ==========================================
// GET QUESTIONS
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const validation = querySchema.safeParse({
      eventId: params.get("eventId"),
      roundNumber: params.get("roundNumber"),
      status: params.get("status") || undefined,
      page: params.get("page") || 1,
      limit: params.get("limit") || 20,
    });

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const { eventId, roundNumber, status, page, limit } = validation.data;

    await requireEventAccess(eventId);

    await connectDB();

    const result = await getQuestions(
      roundNumber as RoundNumber,
      eventId,
      status,
      page,
      limit,
    );

    return NextResponse.json({
      success: true,
      roundNumber,
      questions: result.questions,
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    });
  } catch (error) {
    console.error("Get questions error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve questions.",
      },
      { status: 500 },
    );
  }
}
