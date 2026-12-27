import mongoose from "mongoose";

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

type RoundNumber = 1 | 2 | 3;

// ==========================================
// COUNT ACTIVE QUESTIONS
// ==========================================

async function countActiveQuestions(
  roundNumber: RoundNumber,
  eventId: mongoose.Types.ObjectId,
): Promise<number> {
  const filter = {
    eventId,
    status: "active" as const,
  };

  switch (roundNumber) {
    case 1:
      return Round1Question.countDocuments(filter).exec();

    case 2:
      return Round2Question.countDocuments(filter).exec();

    case 3:
      return Round3Question.countDocuments(filter).exec();
  }
}

// ==========================================
// COUNT EXISTING ASSIGNED QUESTIONS
// ==========================================

async function countExistingAssignedQuestions(
  roundNumber: RoundNumber,
  eventId: mongoose.Types.ObjectId,
  questionIds: mongoose.Types.ObjectId[],
): Promise<number> {
  const filter = {
    _id: {
      $in: questionIds,
    },
    eventId,
  };

  switch (roundNumber) {
    case 1:
      return Round1Question.countDocuments(filter).exec();

    case 2:
      return Round2Question.countDocuments(filter).exec();

    case 3:
      return Round3Question.countDocuments(filter).exec();
  }
}

// ==========================================
// VALIDATE ROUND READINESS
// ==========================================

export async function validateRoundReadiness(
  eventId: string,
  roundNumber: RoundNumber,
): Promise<RoundReadinessResult> {
  const errors: string[] = [];

  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    return {
      ready: false,
      errors: ["Invalid event ID."],
      details: {
        activeTeams: 0,
        activeQuestions: 0,
        assignments: 0,
        roundNumber,
      },
    };
  }

  const eventObjectId = new mongoose.Types.ObjectId(eventId);

  // 1. Validate round configuration.

  const round = await RoundConfig.findOne({
    eventId: eventObjectId,
    roundNumber,
  })
    .lean()
    .exec();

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

  // 2. Get active teams.

  const teams = await Team.find({
    eventId: eventObjectId,
    status: "active",
  })
    .select("_id")
    .lean()
    .exec();

  if (teams.length === 0) {
    errors.push("No active teams are registered.");
  }

  // 3. Count active questions.

  const activeQuestions = await countActiveQuestions(
    roundNumber,
    eventObjectId,
  );

  if (activeQuestions === 0) {
    errors.push("No active questions are available for this round.");
  }

  // 4. Retrieve team assignments.

  const assignments = await TeamAssignment.find({
    eventId: eventObjectId,
    roundNumber,
    status: {
      $in: ["assigned", "locked"],
    },
  })
    .lean()
    .exec();

  if (assignments.length < teams.length) {
    errors.push("Not all active teams have question assignments.");
  }

  // 5. Verify every active team has an assignment.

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

  // 6. Validate that every assignment contains questions.

  for (const assignment of assignments) {
    if (!assignment.questions || assignment.questions.length === 0) {
      errors.push(
        `Team ${assignment.teamId.toString()} has no assigned questions.`,
      );
    }
  }

  // 7. Collect all assigned question IDs.

  const questionIds = assignments.flatMap((assignment) =>
    assignment.questions.map((question) => question.questionId),
  );

  // 8. Validate and deduplicate ObjectIds.

  const uniqueQuestionIds = [
    ...new Map(
      questionIds
        .filter((id) => mongoose.Types.ObjectId.isValid(String(id)))
        .map((id) => {
          const objectId = new mongoose.Types.ObjectId(String(id));

          return [objectId.toString(), objectId] as const;
        }),
    ).values(),
  ];

  if (
    uniqueQuestionIds.length !==
    new Set(questionIds.map((id) => String(id))).size
  ) {
    errors.push("Some assigned question IDs are invalid.");
  }

  // 9. Verify assigned questions exist and belong to this event.

  if (uniqueQuestionIds.length > 0) {
    const existingQuestions = await countExistingAssignedQuestions(
      roundNumber,
      eventObjectId,
      uniqueQuestionIds,
    );

    if (existingQuestions !== uniqueQuestionIds.length) {
      errors.push(
        "Some assigned questions do not exist or belong to another event.",
      );
    }
  }

  // 10. Return readiness result.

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
