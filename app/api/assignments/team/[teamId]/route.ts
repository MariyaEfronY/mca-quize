import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";

import connectDB from "@/lib/mongodb";
import Team from "@/models/Team";
import TeamAssignment from "@/models/TeamAssignment";

import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{
      teamId: string;
    }>;
  },
) {
  try {
    const { teamId } = await params;

    if (!Types.ObjectId.isValid(teamId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid team ID.",
        },
        { status: 400 },
      );
    }

    const eventId = request.nextUrl.searchParams.get("eventId");

    if (!eventId || !Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Valid event ID required.",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);
    await connectDB();

    const team = await Team.findOne({
      _id: teamId,
      eventId,
    }).lean();

    if (!team) {
      return NextResponse.json(
        {
          success: false,
          message: "Team not found.",
        },
        { status: 404 },
      );
    }

    const assignments = await TeamAssignment.find({
      eventId,
      teamId,
    })
      .sort({ roundNumber: 1 })
      .lean();

    return NextResponse.json({
      success: true,

      team: {
        id: team._id,
        teamName: team.teamName,
        teamCode: team.teamCode,
        teamOrder: team.teamOrder,
      },

      assignments,
    });
  } catch (error) {
    console.error("Team assignments error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve team assignments.",
      },
      { status: 500 },
    );
  }
}
