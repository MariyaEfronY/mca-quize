import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth";

import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";

type RoundInput = {
  roundNumber: number;
  roundName: string;
  description?: string;
  settings: {
    teamTimeLimitSeconds: number | null;
    allowSkip: boolean;
    allowPause: boolean;
    showAnswerAfterQuestion: boolean;
  };
};

function isValidRound(round: RoundInput): boolean {
  if (
    !round ||
    !Number.isInteger(round.roundNumber) ||
    round.roundNumber < 1 ||
    round.roundNumber > 3 ||
    typeof round.roundName !== "string" ||
    !round.roundName.trim() ||
    !round.settings
  ) {
    return false;
  }

  const timeLimit = round.settings.teamTimeLimitSeconds;

  if (timeLimit !== null && (!Number.isInteger(timeLimit) || timeLimit < 1)) {
    return false;
  }

  return (
    typeof round.settings.allowSkip === "boolean" &&
    typeof round.settings.allowPause === "boolean" &&
    typeof round.settings.showAnswerAfterQuestion === "boolean"
  );
}

// GET ALL EVENTS
export async function GET() {
  try {
    await requireAdmin();
    await connectDB();

    const events = await Event.find({}).sort({ createdAt: -1 }).lean();

    return NextResponse.json({
      success: true,
      count: events.length,
      events,
    });
  } catch (error) {
    console.error("Get events error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve events.",
      },
      { status: 500 },
    );
  }
}

// CREATE EVENT WITH ROUND CONFIGURATIONS
export async function POST(request: NextRequest) {
  let createdEventId: mongoose.Types.ObjectId | null = null;

  try {
    await requireSuperAdmin();
    await connectDB();

    const body = await request.json();

    const { event: eventInput, rounds } = body as {
      event?: {
        eventName?: string;
        eventCode?: string;
        description?: string;
        eventDate?: string;
        totalRounds?: number;
      };
      rounds?: RoundInput[];
    };

    // Validate event fields
    if (
      !eventInput ||
      typeof eventInput.eventName !== "string" ||
      eventInput.eventName.trim().length < 3 ||
      eventInput.eventName.trim().length > 150
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Event name must contain 3–150 characters.",
        },
        { status: 400 },
      );
    }

    if (
      typeof eventInput.eventCode !== "string" ||
      !/^[A-Za-z0-9_-]{3,30}$/.test(eventInput.eventCode.trim())
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Event code must contain 3–30 letters, numbers, underscores, or hyphens.",
        },
        { status: 400 },
      );
    }

    const totalRounds = Number(eventInput.totalRounds);

    if (!Number.isInteger(totalRounds) || totalRounds < 1 || totalRounds > 3) {
      return NextResponse.json(
        {
          success: false,
          message: "Total rounds must be between 1 and 3.",
        },
        { status: 400 },
      );
    }

    // Validate round configurations
    if (!Array.isArray(rounds) || rounds.length !== totalRounds) {
      return NextResponse.json(
        {
          success: false,
          message: "Provide configuration for every selected round.",
        },
        { status: 400 },
      );
    }

    const sortedRounds = [...rounds].sort(
      (a, b) => a.roundNumber - b.roundNumber,
    );

    for (let index = 0; index < sortedRounds.length; index++) {
      if (
        sortedRounds[index].roundNumber !== index + 1 ||
        !isValidRound(sortedRounds[index])
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid configuration for Round ${index + 1}.`,
          },
          { status: 400 },
        );
      }
    }

    const eventCode = eventInput.eventCode.trim().toUpperCase();

    const existingEvent = await Event.findOne({ eventCode });

    if (existingEvent) {
      return NextResponse.json(
        {
          success: false,
          message: "An event with this event code already exists.",
        },
        { status: 409 },
      );
    }

    // Validate event date
    let eventDate: Date | null = null;

    if (eventInput.eventDate) {
      eventDate = new Date(eventInput.eventDate);

      if (Number.isNaN(eventDate.getTime())) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid event date.",
          },
          { status: 400 },
        );
      }
    }

    // Create event
    const createdEvent = await Event.create({
      eventName: eventInput.eventName.trim(),
      eventCode,
      description: eventInput.description?.trim() || "",
      eventDate: eventDate ?? undefined,
      totalRounds,
      status: "draft",
    });

    createdEventId = createdEvent._id;

    // Automatically create all round configurations
    const roundDocuments = sortedRounds.map((round) => ({
      eventId: createdEvent._id,
      roundNumber: round.roundNumber,
      roundName: round.roundName.trim(),
      description: round.description?.trim() || "",

      settings: {
        teamTimeLimitSeconds: round.settings.teamTimeLimitSeconds,

        allowSkip: round.settings.allowSkip,
        allowPause: round.settings.allowPause,

        showAnswerAfterQuestion: round.settings.showAnswerAfterQuestion,
      },

      status: "draft" as const,
    }));

    const createdRounds = await RoundConfig.insertMany(roundDocuments, {
      ordered: true,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Event and round configurations created successfully.",
        event: createdEvent,
        rounds: createdRounds,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Create event error:", error);

    // Remove the event if round creation failed.
    if (createdEventId) {
      try {
        await Event.deleteOne({ _id: createdEventId });
        await RoundConfig.deleteMany({
          eventId: createdEventId,
        });
      } catch (cleanupError) {
        console.error("Event cleanup error:", cleanupError);
      }
    }

    if (error instanceof Error) {
      if (error.message === "UNAUTHORIZED" || error.message === "FORBIDDEN") {
        return NextResponse.json(
          {
            success: false,
            message: "You are not authorized to create events.",
          },
          { status: 403 },
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create event and round configurations.",
      },
      { status: 500 },
    );
  }
}
