import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import RoundConfig from "@/models/RoundConfig";
import Event from "@/models/Event";

import { roundConfigSchema } from "@/lib/validators";
import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// CREATE ROUND CONFIGURATION
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = roundConfigSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    await requireEventAccess(data.eventId);
    await connectDB();

    const event = await Event.findById(data.eventId);

    if (!event) {
      return NextResponse.json(
        { success: false, message: "Event not found." },
        { status: 404 },
      );
    }

    if (event.status !== "draft") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Round configurations can only be created before event publication.",
        },
        { status: 409 },
      );
    }

    if (data.roundNumber > event.totalRounds) {
      return NextResponse.json(
        {
          success: false,
          message: "Round exceeds the configured event round count.",
        },
        { status: 400 },
      );
    }

    const existing = await RoundConfig.findOne({
      eventId: data.eventId,
      roundNumber: data.roundNumber,
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "This round is already configured.",
        },
        { status: 409 },
      );
    }

    const round = await RoundConfig.create(data);

    return NextResponse.json(
      {
        success: true,
        message: "Round configuration created.",
        round,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Create round error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create round configuration.",
      },
      { status: 500 },
    );
  }
}

// GET ALL ROUND CONFIGURATIONS
export async function GET(request: NextRequest) {
  try {
    const eventId = request.nextUrl.searchParams.get("eventId");

    if (!eventId) {
      return NextResponse.json(
        {
          success: false,
          message: "Event ID is required.",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);
    await connectDB();

    const rounds = await RoundConfig.find({ eventId })
      .sort({ roundNumber: 1 })
      .lean();

    return NextResponse.json({
      success: true,
      count: rounds.length,
      rounds,
    });
  } catch (error) {
    console.error("Get rounds error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve rounds.",
      },
      { status: 500 },
    );
  }
}
