import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import TeamAssignment from "@/models/TeamAssignment";

import { teamAssignmentSchema } from "@/lib/validators";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";

import { validateTeamAssignment } from "@/lib/assignment-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// CREATE ASSIGNMENT
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = teamAssignmentSchema.safeParse(body);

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

    await validateTeamAssignment(data);

    const existing = await TeamAssignment.findOne({
      eventId: data.eventId,
      teamId: data.teamId,
      roundNumber: data.roundNumber,
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Assignment already exists for this team and round.",
        },
        { status: 409 },
      );
    }

    const assignment = await TeamAssignment.create({
      ...data,
      status: "assigned",
      assignedAt: new Date(),
    });

    return NextResponse.json(
      {
        success: true,
        message: "Questions assigned successfully.",
        assignment,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Create assignment error:", error);

    const message = error instanceof Error ? error.message : "";

    const knownErrors: Record<string, string> = {
      INVALID_ID: "Invalid team or event ID.",
      EVENT_NOT_FOUND: "Event not found.",
      EVENT_NOT_EDITABLE: "Event is not editable.",
      ACTIVE_TEAM_NOT_FOUND: "Active team not found.",
      ROUND_NOT_EDITABLE: "Round is not editable.",
      QUESTIONS_REQUIRED: "At least one question is required.",
      DUPLICATE_QUESTION_IDS: "Duplicate questions are not allowed.",
      DUPLICATE_SEQUENCES: "Duplicate question sequences are not allowed.",
      INVALID_SEQUENCE:
        "Question sequences must be continuous, starting from 1.",
      INCORRECT_QUESTION_COUNT: "Incorrect number of assigned questions.",
      INVALID_OR_INACTIVE_QUESTIONS: "Some questions are missing or inactive.",
      QUESTION_MODEL_MISMATCH: "Question collection does not match the round.",
    };

    return NextResponse.json(
      {
        success: false,
        message: knownErrors[message] ?? "Unable to create assignment.",
      },
      {
        status: knownErrors[message] ? 400 : 500,
      },
    );
  }
}

// GET ASSIGNMENTS
export async function GET(request: NextRequest) {
  try {
    const eventId = request.nextUrl.searchParams.get("eventId");

    const rawRoundNumber = request.nextUrl.searchParams.get("roundNumber");

    const roundNumber = rawRoundNumber
      ? parseRoundNumber(rawRoundNumber)
      : null;

    if (!eventId || roundNumber === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Valid event ID and round number are required.",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);
    await connectDB();

    const assignments = await TeamAssignment.find({
      eventId,
      roundNumber,
    })
      .populate("teamId", "teamName teamCode teamOrder status")
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json({
      success: true,
      count: assignments.length,
      assignments,
    });
  } catch (error) {
    console.error("Get assignments error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve assignments.",
      },
      { status: 500 },
    );
  }
}
