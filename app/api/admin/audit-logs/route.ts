import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { getAuthSession } from "@/lib/auth";

import AuditLog from "@/models/AuditLog";

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const session = await getAuthSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);

    const eventId = searchParams.get("eventId");

    const page = Math.max(1, Number(searchParams.get("page") || 1));

    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit") || 20)),
    );

    const filter: Record<string, unknown> = {};

    if (session.role === "event_admin") {
      if (!session.eventId) {
        return NextResponse.json(
          {
            success: false,
            message: "Event access not configured",
          },
          { status: 403 },
        );
      }

      filter.eventId = session.eventId;
    } else if (eventId) {
      if (!mongoose.Types.ObjectId.isValid(eventId)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid eventId",
          },
          { status: 400 },
        );
      }

      filter.eventId = eventId;
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate("adminId", "name email role")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      AuditLog.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },

      logs,
    });
  } catch (error) {
    console.error("Audit logs error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve audit logs",
      },
      { status: 500 },
    );
  }
}
