import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";

import connectDB from "@/lib/mongodb";
import Event from "@/models/Event";
import { requireEventAccess, requireSuperAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateEventSchema = z
  .object({
    eventName: z.string().trim().min(3).max(150).optional(),

    description: z.string().max(1000).optional(),

    eventDate: z.coerce.date().optional(),

    status: z.enum(["draft", "published", "ongoing", "completed"]).optional(),

    totalRounds: z.number().int().min(1).max(3).optional(),
  })
  .strict();

// GET EVENT
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> },
) {
  try {
    const { eventId } = await params;

    if (!Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        { success: false, message: "Invalid event ID." },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);
    await connectDB();

    const event = await Event.findById(eventId);

    if (!event) {
      return NextResponse.json(
        { success: false, message: "Event not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      event,
    });
  } catch (error) {
    console.error("Get event error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to retrieve event." },
      { status: 403 },
    );
  }
}

// UPDATE EVENT
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> },
) {
  try {
    const { eventId } = await params;

    if (!Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        { success: false, message: "Invalid event ID." },
        { status: 400 },
      );
    }

    const admin = await requireEventAccess(eventId);

    if (admin.role !== "super_admin") {
      return NextResponse.json(
        { success: false, message: "Only super admins can update events." },
        { status: 403 },
      );
    }

    await connectDB();

    const body = await request.json();
    const validation = updateEventSchema.safeParse(body);

    if (!validation.success || Object.keys(body).length === 0) {
      return NextResponse.json(
        {
          success: false,
          errors: validation.success
            ? "Empty update."
            : validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const event = await Event.findByIdAndUpdate(
      eventId,
      { $set: validation.data },
      { new: true, runValidators: true },
    );

    if (!event) {
      return NextResponse.json(
        { success: false, message: "Event not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Event updated successfully.",
      event,
    });
  } catch (error) {
    console.error("Update event error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to update event." },
      { status: 500 },
    );
  }
}

// DELETE EVENT
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> },
) {
  try {
    const { eventId } = await params;

    if (!Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        { success: false, message: "Invalid event ID." },
        { status: 400 },
      );
    }

    await requireSuperAdmin();
    await connectDB();

    const event = await Event.findById(eventId);

    if (!event) {
      return NextResponse.json(
        { success: false, message: "Event not found." },
        { status: 404 },
      );
    }

    if (event.status !== "draft") {
      return NextResponse.json(
        {
          success: false,
          message: "Only draft events can be deleted.",
        },
        { status: 409 },
      );
    }

    await event.deleteOne();

    return NextResponse.json({
      success: true,
      message: "Draft event deleted successfully.",
    });
  } catch (error) {
    console.error("Delete event error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to delete event." },
      { status: 500 },
    );
  }
}
