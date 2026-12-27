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

    if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        { success: false, message: "Valid eventId is required" },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const scores = await TeamScore.find({
      eventId,
    })
      .populate("teamId", "teamName teamCode teamOrder")
      .sort({
        totalMarks: -1,
      })
      .lean();

    const leaderboard = scores.map((score, index) => ({
      rank: index + 1,
      team: score.teamId,
      totalMarks: score.totalMarks,
      roundScores: score.roundScores,
    }));

    return NextResponse.json({
      success: true,
      count: leaderboard.length,
      leaderboard,
    });
  } catch (error) {
    console.error("Leaderboard error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to retrieve leaderboard" },
      { status: 500 },
    );
  }
}
