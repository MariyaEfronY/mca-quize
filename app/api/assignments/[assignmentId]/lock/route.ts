import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";

import connectDB from "@/lib/mongodb";
import TeamAssignment from "@/models/TeamAssignment";

import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{
      assignmentId: string;
    }>;
  },
) {
  try {
    const { assignmentId } = await params;

    if (!Types.ObjectId.isValid(assignmentId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid assignment ID.",
        },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (
      typeof body.eventId !== "string" ||
      !Types.ObjectId.isValid(body.eventId)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Valid event ID required.",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(body.eventId);
    await connectDB();

    const assignment = await TeamAssignment.findOne({
      _id: assignmentId,
      eventId: body.eventId,
    });

    if (!assignment) {
      return NextResponse.json(
        {
          success: false,
          message: "Assignment not found.",
        },
        { status: 404 },
      );
    }

    if (assignment.status === "locked") {
      return NextResponse.json(
        {
          success: false,
          message: "Assignment is already locked.",
        },
        { status: 409 },
      );
    }

    if (assignment.status !== "assigned") {
      return NextResponse.json(
        {
          success: false,
          message: "Only assigned questions can be locked.",
        },
        { status: 409 },
      );
    }

    if (assignment.questions.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Assignment has no questions.",
        },
        { status: 400 },
      );
    }

    assignment.status = "locked";

    await assignment.save();

    return NextResponse.json({
      success: true,
      message: "Assignment locked successfully.",
      assignment,
    });
  } catch (error) {
    console.error("Lock assignment error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to lock assignment.",
      },
      { status: 500 },
    );
  }
}
