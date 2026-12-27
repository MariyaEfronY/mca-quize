import { NextRequest, NextResponse } from "next/server";

import { verifyProjectorToken } from "@/lib/projector-auth";

export async function GET(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          authenticated: false,
        },
        { status: 401 },
      );
    }

    const token = authorization.slice(7);

    const projector = await verifyProjectorToken(token);

    if (!projector) {
      return NextResponse.json(
        {
          success: false,
          authenticated: false,
          message: "Projector token expired or invalid",
        },
        { status: 401 },
      );
    }

    return NextResponse.json({
      success: true,
      authenticated: true,

      eventId: projector.eventId,

      roundNumber: projector.roundNumber,
    });
  } catch (error) {
    console.error("Projector verification error:", error);

    return NextResponse.json(
      {
        success: false,
        authenticated: false,
      },
      { status: 500 },
    );
  }
}
