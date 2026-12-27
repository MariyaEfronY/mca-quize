import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";

import { createProjectorToken } from "@/lib/projector-auth";

import { createAuditLog } from "@/lib/audit-service";

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();

    const { eventId, roundNumber } = body;

    if (
      !eventId ||
      !mongoose.Types.ObjectId.isValid(eventId) ||
      ![1, 2, 3].includes(Number(roundNumber))
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid event or round",
        },
        { status: 400 },
      );
    }

    const session = await requireEventAccess(eventId);

    const token = await createProjectorToken(eventId, Number(roundNumber));

    await createAuditLog({
      eventId,
      adminId: session.adminId,
      action: "PROJECTOR_TOKEN_CREATED",
      resourceType: "Projector",
      description: "Projector access token generated",
      metadata: {
        roundNumber: Number(roundNumber),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Projector access created",
      token,
      expiresIn: "12 hours",
      roundNumber: Number(roundNumber),
    });
  } catch (error) {
    console.error("Projector token error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create projector access",
      },
      { status: 500 },
    );
  }
}
