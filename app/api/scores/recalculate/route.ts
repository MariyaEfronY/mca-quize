import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import { recalculateEventScores } from "@/lib/score-service";

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();
    const { eventId } = body;

    if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        { success: false, message: "Valid eventId is required" },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const scores = await recalculateEventScores(eventId);

    return NextResponse.json({
      success: true,
      message: "All team scores recalculated successfully",
      totalTeams: scores.length,
      scores,
    });
  } catch (error) {
    console.error("Recalculate scores error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to recalculate scores" },
      { status: 500 },
    );
  }
}
