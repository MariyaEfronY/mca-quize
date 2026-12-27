import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import connectDB from "@/lib/mongodb";
import RoundConfig from "@/models/RoundConfig";

import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateRoundSchema = z
  .object({
    roundName: z.string().trim().min(2).max(100).optional(),

    description: z.string().max(1000).optional(),

    settings: z
      .object({
        questionCount: z.number().int().positive(),

        questionsPerTeam: z.number().int().positive().optional(),

        marksPerQuestion: z.number().min(0),

        negativeMarks: z.number().min(0),

        teamTimeLimitSeconds: z.number().int().positive().optional(),

        allowSkip: z.boolean(),

        allowPause: z.boolean(),

        showAnswerAfterQuestion: z.boolean(),
      })
      .strict()
      .optional(),
  })
  .strict();

type RouteContext = {
  params: Promise<{
    roundNumber: string;
  }>;
};

// GET ROUND
export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    await connectDB();

    const { roundNumber: rawRound } = await params;

    const round = parseRoundNumber(rawRound);

    if (round === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number.",
        },
        { status: 400 },
      );
    }

    const eventId = request.nextUrl.searchParams.get("eventId");

    if (!eventId) {
      return NextResponse.json(
        {
          success: false,
          message: "Event ID required.",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const config = await RoundConfig.findOne({
      eventId,
      roundNumber: round,
    });

    if (!config) {
      return NextResponse.json(
        {
          success: false,
          message: "Round configuration not found.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      round: config,
    });
  } catch (error) {
    console.error("Get round error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve round.",
      },
      { status: 500 },
    );
  }
}

// UPDATE ROUND
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    await connectDB();

    const { roundNumber: rawRound } = await params;

    const round = parseRoundNumber(rawRound);

    if (round === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number.",
        },
        { status: 400 },
      );
    }

    const body = await request.json();

    const eventId = body.eventId;

    if (typeof eventId !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Event ID required.",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const validation = updateRoundSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const existing = await RoundConfig.findOne({
      eventId,
      roundNumber: round,
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Round not found.",
        },
        { status: 404 },
      );
    }

    if (existing.status === "published" || existing.status === "completed") {
      return NextResponse.json(
        {
          success: false,
          message: "Published or completed rounds cannot be edited.",
        },
        { status: 409 },
      );
    }

    const updated = await RoundConfig.findOneAndUpdate(
      {
        eventId,
        roundNumber: round,
      },
      {
        $set: {
          ...validation.data,
          status: "configured",
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    return NextResponse.json({
      success: true,
      message: "Round configuration updated.",
      round: updated,
    });
  } catch (error) {
    console.error("Update round error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update round.",
      },
      { status: 500 },
    );
  }
}
