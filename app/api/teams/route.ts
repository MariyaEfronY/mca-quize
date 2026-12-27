import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import Team from "@/models/Team";
import Event from "@/models/Event";

import { createTeamSchema } from "@/lib/validators";
import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// CREATE TEAM
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = createTeamSchema.safeParse(body);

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
          message: "Teams cannot be created after event publication.",
        },
        { status: 409 },
      );
    }

    const existingTeam = await Team.findOne({
      eventId: data.eventId,
      teamCode: data.teamCode,
    });

    if (existingTeam) {
      return NextResponse.json(
        {
          success: false,
          message: "Team code already exists.",
        },
        { status: 409 },
      );
    }

    const team = await Team.create(data);

    return NextResponse.json(
      {
        success: true,
        message: "Team created successfully.",
        team,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Create team error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create team.",
      },
      { status: 500 },
    );
  }
}

// GET TEAMS BY EVENT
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

    const teams = await Team.find({ eventId }).sort({ teamOrder: 1 }).lean();

    return NextResponse.json({
      success: true,
      count: teams.length,
      teams,
    });
  } catch (error) {
    console.error("Get teams error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve teams.",
      },
      { status: 500 },
    );
  }
}
