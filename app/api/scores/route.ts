import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import TeamScore from "@/models/TeamScore";

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);

    const eventId = searchParams.get("eventId");
    const teamId = searchParams.get("teamId");

    if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        { success: false, message: "Valid eventId is required" },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const filter: Record<string, unknown> = {
      eventId,
    };

    if (teamId) {
      if (!mongoose.Types.ObjectId.isValid(teamId)) {
        return NextResponse.json(
          { success: false, message: "Invalid teamId" },
          { status: 400 },
        );
      }

      filter.teamId = teamId;
    }

    const scores = await TeamScore.find(filter)
      .populate("teamId", "teamName teamCode teamOrder")
      .sort({ totalMarks: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      count: scores.length,
      scores,
    });
  } catch (error) {
    console.error("Get scores error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to retrieve scores" },
      { status: 500 },
    );
  }
}
