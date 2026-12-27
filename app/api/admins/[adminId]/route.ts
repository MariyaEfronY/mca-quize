import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";

import EventAdmin from "@/models/EventAdmin";
import Event from "@/models/Event";
import { requireSuperAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ adminId: string }>;
};

const updateAdminSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z
      .string()
      .trim()
      .email()
      .transform((value) => value.toLowerCase())
      .optional(),
    eventId: z
      .string()
      .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        "Invalid event ID",
      )
      .optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required.",
  );

function errorResponse(error: unknown) {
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

  console.error("Admin management error:", error);

  return NextResponse.json(
    { success: false, message: "Internal server error." },
    { status: 500 },
  );
}

// GET: Get administrator details
export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    await requireSuperAdmin();

    const { adminId } = await params;

    if (!mongoose.Types.ObjectId.isValid(adminId)) {
      return NextResponse.json(
        { success: false, message: "Invalid administrator ID." },
        { status: 400 },
      );
    }

    const admin = await EventAdmin.findById(adminId).select("-password").lean();

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Administrator not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      admin,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

// PATCH: Update administrator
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

    const validation = updateAdminSchema.safeParse(await request.json());

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid administrator details.",
          errors: validation.error.flatten(),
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
          message: "Super Admin accounts cannot be modified here.",
        },
        { status: 403 },
      );
    }

    const data = validation.data;

    if (data.email) {
      const emailExists = await EventAdmin.findOne({
        email: data.email,
        _id: { $ne: adminId },
      });

      if (emailExists) {
        return NextResponse.json(
          {
            success: false,
            message: "Email already registered.",
          },
          { status: 409 },
        );
      }

      admin.email = data.email;
    }

    if (data.eventId) {
      const eventExists = await Event.exists({
        _id: data.eventId,
      });

      if (!eventExists) {
        return NextResponse.json(
          {
            success: false,
            message: "Selected event does not exist.",
          },
          { status: 404 },
        );
      }

      admin.eventId = new mongoose.Types.ObjectId(data.eventId);
    }

    if (data.name) {
      admin.name = data.name;
    }

    await admin.save();

    return NextResponse.json({
      success: true,
      message: "Administrator updated successfully.",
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
    return errorResponse(error);
  }
}

// DELETE: Delete Event Admin
export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    await requireSuperAdmin();

    const { adminId } = await params;

    if (!mongoose.Types.ObjectId.isValid(adminId)) {
      return NextResponse.json(
        { success: false, message: "Invalid administrator ID." },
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
          message: "Super Admin accounts cannot be deleted here.",
        },
        { status: 403 },
      );
    }

    await EventAdmin.findByIdAndDelete(adminId);

    return NextResponse.json({
      success: true,
      message: "Event Admin deleted successfully.",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
