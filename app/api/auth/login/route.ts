import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import EventAdmin from "@/models/EventAdmin";
import { adminLoginSchema } from "@/lib/validators";
import { createAdminSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    // 1. Connect to MongoDB
    await connectDB();

    // 2. Read request body
    const body = await request.json();

    // 3. Validate login credentials
    const validation = adminLoginSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid login details.",
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const { email, password } = validation.data;

    // 4. Find organizer and retrieve password hash
    const admin = await EventAdmin.findOne({
      email: email.toLowerCase(),
    }).select("+password");

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid email or password.",
        },
        { status: 401 },
      );
    }

    // 5. Check account status
    if (!admin.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Your organizer account is inactive.",
        },
        { status: 403 },
      );
    }

    // 6. Verify password
    const isPasswordValid = await admin.comparePassword(password);

    if (!isPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid email or password.",
        },
        { status: 401 },
      );
    }

    // 7. Update last login
    admin.lastLoginAt = new Date();

    await admin.save();

    // 8. Create secure session cookie
    await createAdminSession(admin);

    // 9. Return safe organizer information
    return NextResponse.json(
      {
        success: true,
        message: "Login successful.",
        admin: {
          id: admin._id.toString(),
          name: admin.name,
          email: admin.email,
          role: admin.role,
          eventId: admin.eventId ? admin.eventId.toString() : null,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Admin login error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Internal server error.",
      },
      { status: 500 },
    );
  }
}
