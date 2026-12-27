import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";

import connectDB from "@/lib/mongodb";
import Team from "@/models/Team";
import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";

const statusSchema = z.object({
  status: z.enum(["active", "inactive"]),
});

// UPDATE TEAM STATUS
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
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

    const body = await request.json();

    const validation = statusSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    await connectDB();

    const team = await Team.findById(teamId);

    if (!team) {
      return NextResponse.json(
        {
          success: false,
          message: "Team not found.",
        },
        { status: 404 },
      );
    }

    await requireEventAccess(team.eventId.toString());

    team.status = validation.data.status;

    await team.save();

    return NextResponse.json({
      success: true,
      message: `Team ${validation.data.status} successfully.`,
      team,
    });
  } catch (error) {
    console.error("Team status update error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update team status.",
      },
      { status: 500 },
    );
  }
}
