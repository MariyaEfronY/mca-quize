import { NextRequest, NextResponse } from "next/server";

import { HeadObjectCommand } from "@aws-sdk/client-s3";

import connectDB from "@/lib/mongodb";

import Round2Question from "@/models/Round2Question";
import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";

import { s3Client, AWS_BUCKET_NAME } from "@/lib/s3";

import { createRound2QuestionSchema } from "@/lib/validators";

import { requireEventAccess } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = createRound2QuestionSchema.safeParse(body);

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
      roundNumber: 2,
    });

    if (!round || !["draft", "configured"].includes(round.status)) {
      return NextResponse.json(
        {
          success: false,
          message: "Round 2 is not editable.",
        },
        { status: 409 },
      );
    }

    const existing = await Round2Question.findOne({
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
      if (!data.media.s3Key.startsWith("BOOTFETE-2K27/")) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid image storage path.",
          },
          { status: 400 },
        );
      }

      const result = await s3Client.send(
        new HeadObjectCommand({
          Bucket: AWS_BUCKET_NAME,
          Key: data.media.s3Key,
        }),
      );

      if (
        result.ContentType !== data.media.contentType ||
        result.ContentLength !== data.media.fileSize ||
        !result.ContentLength ||
        result.ContentLength > 5 * 1024 * 1024
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Image verification failed.",
          },
          { status: 400 },
        );
      }
    }

    const question = await Round2Question.create({
      ...data,
      status: "active",
    });

    return NextResponse.json(
      {
        success: true,
        message: "Round 2 question created.",
        question,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Round 2 question error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create Round 2 question.",
      },
      { status: 500 },
    );
  }
}
