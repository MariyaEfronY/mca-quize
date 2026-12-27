import { NextResponse } from "next/server";

import { destroyAdminSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    // Destroy organizer session
    await destroyAdminSession();

    return NextResponse.json(
      {
        success: true,
        message: "Logged out successfully.",
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    console.error("Admin logout error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to logout.",
      },
      {
        status: 500,
      },
    );
  }
}
