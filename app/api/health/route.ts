import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongodb";

export async function GET() {
  try {
    await connectDB();

    return NextResponse.json({
      success: true,
      message: "BOOTFETE API is running successfully",
      database: {
        status: "connected",
        name: mongoose.connection.name,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "API is running, but database connection failed",
        database: {
          status: "disconnected",
        },
      },
      { status: 503 },
    );
  }
}
