import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";

import EventAdmin from "@/models/EventAdmin";
import Event from "@/models/Event";
import { requireSuperAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z
    .string()
    .trim()
    .email()
    .transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  role: z.literal("event_admin"),
  eventId: z
    .string()
    .refine(
      (value) => mongoose.Types.ObjectId.isValid(value),
      "Invalid event ID",
    ),
});

function handleError(error: unknown) {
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

  console.error("Admin API error:", error);

  return NextResponse.json(
    { success: false, message: "Internal server error." },
    { status: 500 },
  );
}

// GET: List administrators
export async function GET() {
  try {
    await requireSuperAdmin();

    const admins = await EventAdmin.find({})
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      count: admins.length,
      admins,
    });
  } catch (error) {
    return handleError(error);
  }
}

// POST: Create Event Admin
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin();

    const body = await request.json();

    const validation = createAdminSchema.safeParse(body);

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

    const data = validation.data;

    const existingAdmin = await EventAdmin.findOne({
      email: data.email,
    });

    if (existingAdmin) {
      return NextResponse.json(
        {
          success: false,
          message: "An administrator with this email already exists.",
        },
        { status: 409 },
      );
    }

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

    // The EventAdmin pre-save hook hashes this password.
    const admin = await EventAdmin.create({
      name: data.name,
      email: data.email,
      password: data.password,
      role: "event_admin",
      eventId: data.eventId,
      isActive: true,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Event Admin created successfully.",
        admin: {
          _id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          eventId: admin.eventId,
          isActive: admin.isActive,
          createdAt: admin.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof mongoose.Error && error.name === "ValidationError") {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 },
      );
    }

    if (
      error instanceof mongoose.mongo.MongoServerError &&
      error.code === 11000
    ) {
      return NextResponse.json(
        { success: false, message: "Email already registered." },
        { status: 409 },
      );
    }

    return handleError(error);
  }
}
