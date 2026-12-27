import type { Model } from "mongoose";

import RoundConfig from "@/models/RoundConfig";
import Team from "@/models/Team";
import TeamAssignment from "@/models/TeamAssignment";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

export interface RoundReadinessResult {
  ready: boolean;
  errors: string[];
  details: {
    activeTeams: number;
    activeQuestions: number;
    assignments: number;
    roundNumber: number;
  };
}

// Common model type for all three rounds.
const questionModels: Record<number, Model<any>> = {
  1: Round1Question,
  2: Round2Question,
  3: Round3Question,
};

export async function validateRoundReadiness(
  eventId: string,
  roundNumber: 1 | 2 | 3,
): Promise<RoundReadinessResult> {
  const errors: string[] = [];

  // Validate round configuration.
  const round = await RoundConfig.findOne({
    eventId,
    roundNumber,
  });

  if (!round) {
    return {
      ready: false,
      errors: ["Round configuration does not exist."],
      details: {
        activeTeams: 0,
        activeQuestions: 0,
        assignments: 0,
        roundNumber,
      },
    };
  }

  // Get active teams.
  const teams = await Team.find({
    eventId,
    status: "active",
  })
    .select("_id")
    .lean();

  if (teams.length === 0) {
    errors.push("No active teams are registered.");
  }

  // Resolve the correct question model.
  const QuestionModel = questionModels[roundNumber];

  if (!QuestionModel) {
    throw new Error("INVALID_ROUND");
  }

  // Count active questions.
  const activeQuestions = await QuestionModel.countDocuments({
    eventId,
    status: "active",
  });

  if (activeQuestions < round.settings.questionCount) {
    errors.push(
      `Required ${round.settings.questionCount} questions, but only ${activeQuestions} active questions exist.`,
    );
  }

  // Retrieve team assignments.
  const assignments = await TeamAssignment.find({
    eventId,
    roundNumber,
    status: {
      $in: ["assigned", "locked"],
    },
  }).lean();

  if (assignments.length < teams.length) {
    errors.push("Not all active teams have question assignments.");
  }

  // Verify every active team has an assignment.
  const assignedTeamIds = new Set(
    assignments.map((assignment) => assignment.teamId.toString()),
  );

  for (const team of teams) {
    if (!assignedTeamIds.has(team._id.toString())) {
      errors.push(
        `Team ${team._id.toString()} has no assignment for Round ${roundNumber}.`,
      );
    }
  }

  // Validate questions assigned to each team.
  const requiredPerTeam =
    round.settings.questionsPerTeam ?? round.settings.questionCount;

  for (const assignment of assignments) {
    if (assignment.questions.length !== requiredPerTeam) {
      errors.push(
        `Team ${assignment.teamId.toString()} has an incorrect number of assigned questions.`,
      );
    }
  }

  // Collect all assigned question IDs.
  const questionIds = assignments.flatMap((assignment) =>
    assignment.questions.map((question) => question.questionId),
  );

  // Remove duplicate question IDs.
  const uniqueQuestionIds = [
    ...new Map(questionIds.map((id) => [id.toString(), id])).values(),
  ];

  // Verify assigned questions exist and belong to the event.
  if (uniqueQuestionIds.length > 0) {
    const existingQuestions = await QuestionModel.countDocuments({
      _id: {
        $in: uniqueQuestionIds,
      },
      eventId,
    });

    if (existingQuestions !== uniqueQuestionIds.length) {
      errors.push(
        "Some assigned questions do not exist or belong to another event.",
      );
    }
  }

  return {
    ready: errors.length === 0,
    errors,
    details: {
      activeTeams: teams.length,
      activeQuestions,
      assignments: assignments.length,
      roundNumber,
    },
  };
}
