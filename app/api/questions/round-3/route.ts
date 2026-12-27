import { NextRequest, NextResponse } from "next/server";

import { HeadObjectCommand } from "@aws-sdk/client-s3";

import connectDB from "@/lib/mongodb";

import Round3Question from "@/models/Round3Question";
import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";

import { s3Client, AWS_BUCKET_NAME } from "@/lib/s3";

import { createRound3QuestionSchema } from "@/lib/validators";

import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";

async function verifyImage(media: {
  s3Key: string;
  contentType: string;
  fileSize: number;
}) {
  if (!media.s3Key.startsWith("BOOTFETE-2K27/")) {
    throw new Error("Invalid image storage path.");
  }

  const result = await s3Client.send(
    new HeadObjectCommand({
      Bucket: AWS_BUCKET_NAME,
      Key: media.s3Key,
    }),
  );

  if (
    result.ContentType !== media.contentType ||
    result.ContentLength !== media.fileSize ||
    !result.ContentLength ||
    result.ContentLength > 5 * 1024 * 1024
  ) {
    throw new Error("Image verification failed.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = createRound3QuestionSchema.safeParse(body);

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
          message: "Event is not accepting question changes.",
        },
        { status: 409 },
      );
    }

    const round = await RoundConfig.findOne({
      eventId: data.eventId,
      roundNumber: 3,
    });

    if (!round || !["draft", "configured"].includes(round.status)) {
      return NextResponse.json(
        {
          success: false,
          message: "Round 3 is not editable.",
        },
        { status: 409 },
      );
    }

    const existing = await Round3Question.findOne({
      eventId: data.eventId,
      questionNumber: data.questionNumber,
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Question number already exists.",
        },
        { status: 409 },
      );
    }

    if (data.media) {
      await verifyImage(data.media);
    }

    if (data.options) {
      for (const option of data.options) {
        if (option.media) {
          await verifyImage(option.media);
        }
      }
    }

    const question = await Round3Question.create({
      ...data,
      status: "active",
    });

    return NextResponse.json(
      {
        success: true,
        message: "Round 3 question created.",
        question,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Round 3 question error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create Round 3 question.",
      },
      { status: 500 },
    );
  }
}
