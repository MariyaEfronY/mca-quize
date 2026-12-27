import { NextRequest, NextResponse } from "next/server";

import { HeadObjectCommand } from "@aws-sdk/client-s3";

import { s3Client, AWS_BUCKET_NAME } from "@/lib/s3";

import { requireEventAccess } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import { z } from "zod";

export const runtime = "nodejs";

const confirmSchema = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/),

  s3Key: z.string().startsWith("BOOTFETE-2K27/"),

  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = confirmSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    await requireEventAccess(data.eventId);
    await connectDB();

    const command = new HeadObjectCommand({
      Bucket: AWS_BUCKET_NAME,
      Key: data.s3Key,
    });

    const result = await s3Client.send(command);

    const actualSize = result.ContentLength ?? 0;

    if (actualSize <= 0 || actualSize > 5 * 1024 * 1024) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid image size.",
        },
        { status: 400 },
      );
    }

    if (result.ContentType !== data.contentType) {
      return NextResponse.json(
        {
          success: false,
          message: "Image content type mismatch.",
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Image uploaded and verified successfully.",
      media: {
        s3Key: data.s3Key,
        contentType: result.ContentType,
        fileName: data.s3Key.split("/").pop(),
        fileSize: actualSize,
      },
    });
  } catch (error) {
    console.error("Image verification error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to verify uploaded image.",
      },
      { status: 400 },
    );
  }
}
