import { NextRequest, NextResponse } from "next/server";

import { verifyProjectorToken } from "@/lib/projector-auth";

export async function GET(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          connected: false,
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
          connected: false,
        },
        { status: 401 },
      );
    }

    return NextResponse.json({
      success: true,

      connected: true,

      eventId: projector.eventId,

      roundNumber: projector.roundNumber,

      serverTime: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        connected: false,
      },
      { status: 500 },
    );
  }
}
