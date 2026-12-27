import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import RoundConfig from "@/models/RoundConfig";

import { requireEventAccess } from "@/lib/auth";
import { validateRoundReadiness } from "@/lib/round-readiness";
import { parseRoundNumber } from "@/lib/round-types";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ roundNumber: string }>;
  },
) {
  try {
    const { roundNumber: rawRoundNumber } = await params;

    // Validate and narrow the round number to 1 | 2 | 3
    const round = parseRoundNumber(rawRoundNumber);

    if (round === null) {
      return NextResponse.json(
        { success: false, message: "Invalid round number." },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (typeof body.eventId !== "string" || !body.eventId.trim()) {
      return NextResponse.json(
        { success: false, message: "Event ID required." },
        { status: 400 },
      );
    }

    await requireEventAccess(body.eventId);
    await connectDB();

    const config = await RoundConfig.findOne({
      eventId: body.eventId,
      roundNumber: round,
    });

    if (!config) {
      return NextResponse.json(
        { success: false, message: "Round not found." },
        { status: 404 },
      );
    }

    if (config.status === "completed") {
      return NextResponse.json(
        { success: false, message: "Round already completed." },
        { status: 409 },
      );
    }

    if (config.status === "published") {
      return NextResponse.json(
        { success: false, message: "Round already published." },
        { status: 409 },
      );
    }

    // Validate teams, questions, and assignments before publishing.
    const readiness = await validateRoundReadiness(body.eventId, round);

    if (!readiness.ready) {
      return NextResponse.json(
        {
          success: false,
          message: "Round is not ready for publication.",
          errors: readiness.errors,
        },
        { status: 422 },
      );
    }

    config.status = "published";

    await config.save();

    return NextResponse.json({
      success: true,
      message: "Round published successfully.",
      round: config,
    });
  } catch (error) {
    console.error("Publish round error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to publish round.",
      },
      { status: 500 },
    );
  }
}
