import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";

import connectDB from "@/lib/mongodb";
import TeamAssignment from "@/models/TeamAssignment";

import { requireEventAccess } from "@/lib/auth";
import { validateTeamAssignment } from "@/lib/assignment-service";

export const runtime = "nodejs";

const updateSchema = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/),

  questions: z
    .array(
      z.object({
        questionId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        sequence: z.number().int().positive(),
      }),
    )
    .min(1),
});

type RouteContext = {
  params: Promise<{
    assignmentId: string;
  }>;
};

// GET ASSIGNMENT
export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const { assignmentId } = await params;

    if (!Types.ObjectId.isValid(assignmentId)) {
      return NextResponse.json(
        { success: false, message: "Invalid assignment ID." },
        { status: 400 },
      );
    }

    await connectDB();

    const assignment = await TeamAssignment.findById(assignmentId)
      .populate("teamId")
      .lean();

    if (!assignment) {
      return NextResponse.json(
        { success: false, message: "Assignment not found." },
        { status: 404 },
      );
    }

    await requireEventAccess(assignment.eventId.toString());

    return NextResponse.json({
      success: true,
      assignment,
    });
  } catch (error) {
    console.error("Get assignment error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to retrieve assignment." },
      { status: 500 },
    );
  }
}

// UPDATE ASSIGNMENT
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const { assignmentId } = await params;

    if (!Types.ObjectId.isValid(assignmentId)) {
      return NextResponse.json(
        { success: false, message: "Invalid assignment ID." },
        { status: 400 },
      );
    }

    const body = await request.json();

    const validation = updateSchema.safeParse(body);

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

    const existing = await TeamAssignment.findOne({
      _id: assignmentId,
      eventId: data.eventId,
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Assignment not found." },
        { status: 404 },
      );
    }

    if (existing.status === "locked" || existing.status === "completed") {
      return NextResponse.json(
        {
          success: false,
          message: "Locked assignments cannot be modified.",
        },
        { status: 409 },
      );
    }

    await validateTeamAssignment({
      eventId: existing.eventId.toString(),
      teamId: existing.teamId.toString(),
      roundNumber: existing.roundNumber,
      questionModel: existing.questionModel,
      questions: data.questions,
    });

    existing.questions = data.questions.map((question) => ({
      questionId: new Types.ObjectId(question.questionId),
      sequence: question.sequence,
    }));

    existing.status = "assigned";
    existing.assignedAt = new Date();

    await existing.save();

    return NextResponse.json({
      success: true,
      message: "Assignment updated successfully.",
      assignment: existing,
    });
  } catch (error) {
    console.error("Update assignment error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update assignment.",
      },
      { status: 400 },
    );
  }
}
