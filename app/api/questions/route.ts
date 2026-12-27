import { NextRequest, NextResponse } from "next/server";
import type { Model } from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/),

  roundNumber: z.coerce.number().int().min(1).max(3),

  status: z.enum(["draft", "active", "archived"]).optional(),

  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(20),
});

// Use a common Mongoose model type.
const questionModels: Record<number, Model<any>> = {
  1: Round1Question,
  2: Round2Question,
  3: Round3Question,
};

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

    // Resolve the correct question model.
    const QuestionModel = questionModels[roundNumber];

    if (!QuestionModel) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number",
        },
        { status: 400 },
      );
    }

    const filter: Record<string, any> = {
      eventId,
    };

    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [questions, total] = await Promise.all([
      QuestionModel.find(filter)
        .sort({ questionNumber: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      QuestionModel.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      roundNumber,
      questions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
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
