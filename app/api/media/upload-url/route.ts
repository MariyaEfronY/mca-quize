import { NextRequest, NextResponse } from "next/server";

import { PutObjectCommand } from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import connectDB from "@/lib/mongodb";
import { s3Client, AWS_BUCKET_NAME } from "@/lib/s3";
import { generateBootfeteS3Key } from "@/lib/s3";

import { requireEventAccess } from "@/lib/auth";

import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";

import { z } from "zod";

export const runtime = "nodejs";

const uploadSchema = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/),

  roundNumber: z.union([z.literal(1), z.literal(2), z.literal(3)]),

  questionNumber: z.number().int().positive(),

  fileName: z.string().min(1).max(255),

  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),

  fileSize: z
    .number()
    .positive()
    .max(5 * 1024 * 1024),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = uploadSchema.safeParse(body);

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

    const event = await Event.findById(data.eventId);

    if (!event || event.status !== "draft") {
      return NextResponse.json(
        {
          success: false,
          message: "Event is not available for question uploads.",
        },
        { status: 409 },
      );
    }

    const round = await RoundConfig.findOne({
      eventId: data.eventId,
      roundNumber: data.roundNumber,
    });

    if (!round || !["draft", "configured"].includes(round.status)) {
      return NextResponse.json(
        {
          success: false,
          message: "Round is not available for question uploads.",
        },
        { status: 409 },
      );
    }

    const s3Key = generateBootfeteS3Key(
      data.roundNumber,
      data.questionNumber,
      data.fileName,
    );

    const command = new PutObjectCommand({
      Bucket: AWS_BUCKET_NAME,
      Key: s3Key,
      ContentType: data.contentType,
      ContentLength: data.fileSize,
    });

    const uploadUrl = await getSignedUrl(s3Client, command, {
      expiresIn: 300,
    });

    return NextResponse.json({
      success: true,
      message: "Upload URL generated.",
      upload: {
        uploadUrl,
        s3Key,
        expiresIn: 300,
        contentType: data.contentType,
        fileSize: data.fileSize,
      },
    });
  } catch (error) {
    console.error("S3 upload URL error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to generate upload URL.",
      },
      { status: 500 },
    );
  }
}
