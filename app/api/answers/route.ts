import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";

import AnswerRecord from "@/models/AnswerRecord";
import TeamAssignment from "@/models/TeamAssignment";
import RoundConfig from "@/models/RoundConfig";

import type { QuestionModelName } from "@/models/TeamAssignment";

type RoundNumber = 1 | 2 | 3;

const validModels: QuestionModelName[] = [
  "Round1Question",
  "Round2Question",
  "Round3Question",
];

function isValidQuestionModel(value: unknown): value is QuestionModelName {
  return (
    typeof value === "string" && validModels.some((model) => model === value)
  );
}

function isRoundNumber(value: number | null): value is RoundNumber {
  return value === 1 || value === 2 || value === 3;
}

// ==========================================
// GET ANSWER RECORDS
// ==========================================

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);

    const eventId = searchParams.get("eventId");
    const teamId = searchParams.get("teamId");
    const rawRoundNumber = searchParams.get("roundNumber");

    if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Valid eventId is required",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    if (teamId && !mongoose.Types.ObjectId.isValid(teamId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid teamId",
        },
        { status: 400 },
      );
    }

    let round: RoundNumber | undefined;

    if (rawRoundNumber) {
      const parsedRound = parseRoundNumber(rawRoundNumber);

      if (!isRoundNumber(parsedRound)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid roundNumber",
          },
          { status: 400 },
        );
      }

      round = parsedRound;
    }

    const filter = {
      eventId: new mongoose.Types.ObjectId(eventId),

      ...(teamId ? { teamId: new mongoose.Types.ObjectId(teamId) } : {}),

      ...(round !== undefined ? { roundNumber: round } : {}),
    };

    const answers = await AnswerRecord.find(filter)
      .populate("teamId", "teamName teamCode")
      .sort({
        roundNumber: 1,
        createdAt: 1,
      })
      .lean()
      .exec();

    return NextResponse.json({
      success: true,
      count: answers.length,
      answers,
    });
  } catch (error) {
    console.error("Get answers error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve answers",
      },
      { status: 500 },
    );
  }
}

// ==========================================
// CREATE OR RETRIEVE ANSWER RECORD
// ==========================================

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body: unknown = await request.json();

    if (typeof body !== "object" || body === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid answer record data",
        },
        { status: 400 },
      );
    }

    const { eventId, teamId, roundNumber, questionId, questionModel } =
      body as Record<string, unknown>;

    if (
      typeof eventId !== "string" ||
      typeof teamId !== "string" ||
      typeof questionId !== "string" ||
      !isValidQuestionModel(questionModel)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid answer record data",
        },
        { status: 400 },
      );
    }

    if (
      !mongoose.Types.ObjectId.isValid(eventId) ||
      !mongoose.Types.ObjectId.isValid(teamId) ||
      !mongoose.Types.ObjectId.isValid(questionId)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid ID provided",
        },
        { status: 400 },
      );
    }

    const parsedRound = parseRoundNumber(String(roundNumber));

    if (!isRoundNumber(parsedRound)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number",
        },
        { status: 400 },
      );
    }

    const round: RoundNumber = parsedRound;

    await requireEventAccess(eventId);

    const expectedModel: QuestionModelName =
      round === 1
        ? "Round1Question"
        : round === 2
          ? "Round2Question"
          : "Round3Question";

    if (questionModel !== expectedModel) {
      return NextResponse.json(
        {
          success: false,
          message: "Question model does not match round",
        },
        { status: 400 },
      );
    }

    const eventObjectId = new mongoose.Types.ObjectId(eventId);
    const teamObjectId = new mongoose.Types.ObjectId(teamId);
    const questionObjectId = new mongoose.Types.ObjectId(questionId);

    const roundConfig = await RoundConfig.findOne({
      eventId: eventObjectId,
      roundNumber: round,
    });

    if (!roundConfig || roundConfig.status !== "published") {
      return NextResponse.json(
        {
          success: false,
          message: "Round is not published",
        },
        { status: 400 },
      );
    }

    const assignment = await TeamAssignment.findOne({
      eventId: eventObjectId,
      teamId: teamObjectId,
      roundNumber: round,
      status: {
        $in: ["assigned", "locked"],
      },
      "questions.questionId": questionObjectId,
    });

    if (!assignment) {
      return NextResponse.json(
        {
          success: false,
          message: "Question is not assigned to this team",
        },
        { status: 404 },
      );
    }

    const answerFilter = {
      eventId: eventObjectId,
      teamId: teamObjectId,
      roundNumber: round,
      questionId: questionObjectId,
    };

    const answer = await AnswerRecord.findOneAndUpdate(
      answerFilter,
      {
        $setOnInsert: {
          eventId: eventObjectId,
          teamId: teamObjectId,
          roundNumber: round,
          questionId: questionObjectId,
          questionModel,
          answerStatus: "unanswered",
          awardedMarks: 0,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    ).exec();

    return NextResponse.json({
      success: true,
      message: "Answer record created or retrieved",
      answer,
    });
  } catch (error) {
    console.error("Create answer error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create answer record",
      },
      { status: 500 },
    );
  }
}
