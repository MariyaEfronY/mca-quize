import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import { requireEventAccess } from "@/lib/auth";
import { parseRoundNumber } from "@/lib/round-types";
import LiveSession from "@/models/LiveSession";
import TeamAssignment from "@/models/TeamAssignment";

type Context = {
  params: Promise<{
    roundNumber: string;
  }>;
};

export async function POST(request: NextRequest, context: Context) {
  try {
    await connectDB();

    const { roundNumber: rawRound } = await context.params;

    const roundNumber = parseRoundNumber(rawRound);

    const { eventId } = await request.json();

    if (!eventId || roundNumber === null) {
      return NextResponse.json(
        { success: false, message: "Invalid parameters" },
        { status: 400 },
      );
    }

    await requireEventAccess(eventId);

    const session = await LiveSession.findOne({
      eventId,
      roundNumber,
    });

    if (!session || session.status !== "running") {
      return NextResponse.json(
        { success: false, message: "No running live session" },
        { status: 400 },
      );
    }

    const assignment = await TeamAssignment.findOne({
      eventId,
      teamId: session.currentTeamId,
      roundNumber,
      status: "locked",
    });

    if (!assignment) {
      return NextResponse.json(
        { success: false, message: "Team assignment not found" },
        { status: 404 },
      );
    }

    const currentSequence = session.currentQuestionSequence;

    const nextSequence = currentSequence + 1;

    const nextQuestion = assignment.questions.find(
      (question: any) => question.sequence === nextSequence,
    );

    if (!nextQuestion) {
      session.status = "completed";
      session.completedAt = new Date();
      session.answerRevealed = false;

      session.timer.isActive = false;

      await session.save();

      return NextResponse.json({
        success: true,
        completed: true,
        message: "Team question sequence completed",
        teamId: session.currentTeamId,
      });
    }

    session.currentQuestionId = nextQuestion.questionId;
    session.currentQuestionSequence = nextSequence;

    session.answerRevealed = false;

    // Do not reset the Round 2 team timer.
    await session.save();

    return NextResponse.json({
      success: true,
      completed: false,
      message: "Moved to next question",

      currentQuestionId: session.currentQuestionId,
      currentQuestionSequence: session.currentQuestionSequence,

      teamId: session.currentTeamId,
      timer: session.timer,
    });
  } catch (error) {
    console.error("Next question error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to move to next question" },
      { status: 500 },
    );
  }
}
