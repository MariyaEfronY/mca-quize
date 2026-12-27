import { Types } from "mongoose";

import Team from "@/models/Team";
import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";

import Round1Question from "@/models/Round1Question";
import Round2Question from "@/models/Round2Question";
import Round3Question from "@/models/Round3Question";

export interface AssignmentInput {
  eventId: string;
  teamId: string;
  roundNumber: 1 | 2 | 3;
  questionModel: "Round1Question" | "Round2Question" | "Round3Question";

  questions: {
    questionId: string;
    sequence: number;
  }[];
}

type RoundNumber = 1 | 2 | 3;

type QuestionModelType =
  | typeof Round1Question
  | typeof Round2Question
  | typeof Round3Question;

// ==========================================
// GET QUESTION MODEL
// ==========================================

function getQuestionModel(roundNumber: RoundNumber): QuestionModelType {
  switch (roundNumber) {
    case 1:
      return Round1Question;

    case 2:
      return Round2Question;

    case 3:
      return Round3Question;
  }
}

// ==========================================
// VALIDATE ACTIVE QUESTIONS
// ==========================================

async function findValidQuestions(
  roundNumber: RoundNumber,
  eventId: string,
  questionIds: Types.ObjectId[],
) {
  const filter = {
    _id: { $in: questionIds },
    eventId,
    status: "active" as const,
  };

  switch (roundNumber) {
    case 1:
      return Round1Question.find(filter).select("_id").lean().exec();

    case 2:
      return Round2Question.find(filter).select("_id").lean().exec();

    case 3:
      return Round3Question.find(filter).select("_id").lean().exec();
  }
}

// ==========================================
// VALIDATE TEAM ASSIGNMENT
// ==========================================

export async function validateTeamAssignment(data: AssignmentInput) {
  // 1. Validate IDs.
  if (
    !Types.ObjectId.isValid(data.eventId) ||
    !Types.ObjectId.isValid(data.teamId)
  ) {
    throw new Error("INVALID_ID");
  }

  // 2. Validate question model against round.
  const expectedModel = `Round${data.roundNumber}Question`;

  if (data.questionModel !== expectedModel) {
    throw new Error("QUESTION_MODEL_MISMATCH");
  }

  // 3. Validate event.
  const event = await Event.findById(data.eventId);

  if (!event) {
    throw new Error("EVENT_NOT_FOUND");
  }

  if (event.status !== "draft") {
    throw new Error("EVENT_NOT_EDITABLE");
  }

  // 4. Validate active team.
  const team = await Team.findOne({
    _id: data.teamId,
    eventId: data.eventId,
    status: "active",
  });

  if (!team) {
    throw new Error("ACTIVE_TEAM_NOT_FOUND");
  }

  // 5. Validate round configuration.
  const round = await RoundConfig.findOne({
    eventId: data.eventId,
    roundNumber: data.roundNumber,
  });

  if (!round || !["draft", "configured"].includes(round.status)) {
    throw new Error("ROUND_NOT_EDITABLE");
  }

  // 6. Validate question count.
  if (data.questions.length === 0) {
    throw new Error("QUESTIONS_REQUIRED");
  }

  const questionIds = data.questions.map((question) => question.questionId);

  const sequences = data.questions.map((question) => question.sequence);

  // 7. Prevent duplicate questions.
  if (new Set(questionIds).size !== questionIds.length) {
    throw new Error("DUPLICATE_QUESTION_IDS");
  }

  // 8. Prevent duplicate sequences.
  if (new Set(sequences).size !== sequences.length) {
    throw new Error("DUPLICATE_SEQUENCES");
  }

  // 9. Ensure sequence starts at 1 and has no gaps.
  const sortedSequences = [...sequences].sort((a, b) => a - b);

  const validSequences = sortedSequences.every(
    (sequence, index) => sequence === index + 1,
  );

  if (!validSequences) {
    throw new Error("INVALID_SEQUENCE");
  }

  // 10. Validate required question count.
  const requiredCount =
    round.settings.questionsPerTeam ?? round.settings.questionCount;

  if (data.questions.length !== requiredCount) {
    throw new Error("INCORRECT_QUESTION_COUNT");
  }

  // 11. Resolve the correct question model.
  const QuestionModel = getQuestionModel(data.roundNumber);

  const objectIds = questionIds.map((id) => new Types.ObjectId(id));

  // 12. Verify that all questions exist and are active.
  const validQuestions = await findValidQuestions(
    data.roundNumber,
    data.eventId,
    objectIds,
  );

  if (validQuestions.length !== questionIds.length) {
    throw new Error("INVALID_OR_INACTIVE_QUESTIONS");
  }

  return {
    event,
    team,
    round,
    QuestionModel,
  };
}
