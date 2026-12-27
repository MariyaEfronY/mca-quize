import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";

import AnswerRecord from "@/models/AnswerRecord";
import TeamAssignment from "@/models/TeamAssignment";
import RoundConfig from "@/models/RoundConfig";

import type { QuestionModelName } from "@/models/TeamAssignment";

const validModels: QuestionModelName[] = [
  "Round1Question",
  "Round2Question",
  "Round3Question",
];

function isValidQuestionModel(value: unknown): value is QuestionModelName {
  return (
    typeof value === "string" &&
    validModels.includes(value as QuestionModelName)
  );
}

// GET ANSWER RECORDS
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

    // Mongoose-compatible filter type.
    const filter: Record<string, any> = {
      eventId,
    };

    if (teamId) {
      if (!mongoose.Types.ObjectId.isValid(teamId)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid teamId",
          },
          { status: 400 },
        );
      }

      filter.teamId = teamId;
    }

    if (rawRoundNumber) {
      const round = parseRoundNumber(rawRoundNumber);

      if (round === null) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid roundNumber",
          },
          { status: 400 },
        );
      }

      filter.roundNumber = round;
    }

    const answers = await AnswerRecord.find(filter)
      .populate("teamId", "teamName teamCode")
      .sort({
        roundNumber: 1,
        createdAt: 1,
      })
      .lean();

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

// CREATE OR RETRIEVE ANSWER RECORD
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();

    const { eventId, teamId, roundNumber, questionId, questionModel } = body;

    if (
      !eventId ||
      !teamId ||
      !questionId ||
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

    const round = parseRoundNumber(String(roundNumber));

    if (round === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid round number",
        },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const expectedModel: QuestionModelName =
      `Round${round}Question` as QuestionModelName;

    if (questionModel !== expectedModel) {
      return NextResponse.json(
        {
          success: false,
          message: "Question model does not match round",
        },
        { status: 400 },
      );
    }

    const roundConfig = await RoundConfig.findOne({
      eventId,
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
      eventId,
      teamId,
      roundNumber: round,
      status: {
        $in: ["assigned", "locked"],
      },
      "questions.questionId": questionId,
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

    const answerFilter: Record<string, any> = {
      eventId,
      teamId,
      roundNumber: round,
      questionId,
    };

    const answer = await AnswerRecord.findOneAndUpdate(
      answerFilter,
      {
        $setOnInsert: {
          eventId,
          teamId,
          roundNumber: round,
          questionId,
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
    );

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
