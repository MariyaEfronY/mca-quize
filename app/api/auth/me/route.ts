import { NextResponse } from "next/server";

import { getAuthSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAuthSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          authenticated: false,
          message: "Authentication required.",
        },
        {
          status: 401,
        },
      );
    }

    return NextResponse.json(
      {
        success: true,
        authenticated: true,

        admin: {
          id: session.adminId,
          name: session.name,
          email: session.email,
          role: session.role,
          eventId: session.eventId,
        },

        permissions: {
          canManageAllEvents: session.role === "super_admin",

          canManageAssignedEvent:
            session.role === "event_admin" || session.role === "super_admin",
        },
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    console.error("Get organizer session error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve organizer session.",
      },
      {
        status: 500,
      },
    );
  }
}
