import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";

import connectDB from "@/lib/mongodb";
import Team from "@/models/Team";
import { teamMemberSchema } from "@/lib/validators";
import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateTeamSchema = z
  .object({
    teamName: z.string().trim().min(2).max(100).optional(),

    members: z.array(teamMemberSchema).min(1).max(10).optional(),

    teamOrder: z.number().int().positive().optional(),
  })
  .strict();

// GET TEAM
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    const { teamId } = await params;

    if (!Types.ObjectId.isValid(teamId)) {
      return NextResponse.json(
        { success: false, message: "Invalid team ID." },
        { status: 400 },
      );
    }

    await connectDB();

    const team = await Team.findById(teamId);

    if (!team) {
      return NextResponse.json(
        { success: false, message: "Team not found." },
        { status: 404 },
      );
    }

    await requireEventAccess(team.eventId.toString());

    return NextResponse.json({
      success: true,
      team,
    });
  } catch (error) {
    console.error("Get team error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to retrieve team." },
      { status: 403 },
    );
  }
}

// UPDATE TEAM
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    const { teamId } = await params;

    if (!Types.ObjectId.isValid(teamId)) {
      return NextResponse.json(
        { success: false, message: "Invalid team ID." },
        { status: 400 },
      );
    }

    await connectDB();

    const team = await Team.findById(teamId);

    if (!team) {
      return NextResponse.json(
        { success: false, message: "Team not found." },
        { status: 404 },
      );
    }

    await requireEventAccess(team.eventId.toString());

    const body = await request.json();

    const validation = updateTeamSchema.safeParse(body);

    if (!validation.success || Object.keys(body).length === 0) {
      return NextResponse.json(
        {
          success: false,
          errors: validation.success
            ? "Empty update."
            : validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const updatedTeam = await Team.findByIdAndUpdate(
      teamId,
      { $set: validation.data },
      { new: true, runValidators: true },
    );

    return NextResponse.json({
      success: true,
      message: "Team updated successfully.",
      team: updatedTeam,
    });
  } catch (error) {
    console.error("Update team error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to update team." },
      { status: 500 },
    );
  }
}
