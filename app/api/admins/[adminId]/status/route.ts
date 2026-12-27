import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";

import EventAdmin from "@/models/EventAdmin";
import { requireSuperAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ adminId: string }>;
};

const statusSchema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    await requireSuperAdmin();

    const { adminId } = await params;

    if (!mongoose.Types.ObjectId.isValid(adminId)) {
      return NextResponse.json(
        { success: false, message: "Invalid administrator ID." },
        { status: 400 },
      );
    }

    const validation = statusSchema.safeParse(await request.json());

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid status value.",
        },
        { status: 400 },
      );
    }

    const admin = await EventAdmin.findById(adminId);

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Administrator not found." },
        { status: 404 },
      );
    }

    if (admin.role === "super_admin") {
      return NextResponse.json(
        {
          success: false,
          message: "Super Admin status cannot be changed here.",
        },
        { status: 403 },
      );
    }

    admin.isActive = validation.data.isActive;

    await admin.save();

    return NextResponse.json({
      success: true,
      message: validation.data.isActive
        ? "Administrator activated successfully."
        : "Administrator deactivated successfully.",
      admin: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        eventId: admin.eventId,
        isActive: admin.isActive,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      );
    }

    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { success: false, message: "Super Admin access required." },
        { status: 403 },
      );
    }

    console.error("Admin status error:", error);

    return NextResponse.json(
      { success: false, message: "Internal server error." },
      { status: 500 },
    );
  }
}
