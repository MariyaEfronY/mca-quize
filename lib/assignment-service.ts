import { Types, type Model } from "mongoose";

import Team from "@/models/Team";
import Event from "@/models/Event";
import RoundConfig from "@/models/RoundConfig";
import TeamAssignment from "@/models/TeamAssignment";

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

// Common model type prevents incompatible Mongoose union signatures.
const questionModels: Record<number, Model<any>> = {
  1: Round1Question,
  2: Round2Question,
  3: Round3Question,
};

function getQuestionModel(roundNumber: number): Model<any> {
  const QuestionModel = questionModels[roundNumber];

  if (!QuestionModel) {
    throw new Error("INVALID_ROUND");
  }

  return QuestionModel;
}

export async function validateTeamAssignment(data: AssignmentInput) {
  // Validate IDs.
  if (
    !Types.ObjectId.isValid(data.eventId) ||
    !Types.ObjectId.isValid(data.teamId)
  ) {
    throw new Error("INVALID_ID");
  }

  // Validate question model against round.
  const expectedModel = `Round${data.roundNumber}Question`;

  if (data.questionModel !== expectedModel) {
    throw new Error("QUESTION_MODEL_MISMATCH");
  }

  // Validate event.
  const event = await Event.findById(data.eventId);

  if (!event) {
    throw new Error("EVENT_NOT_FOUND");
  }

  if (event.status !== "draft") {
    throw new Error("EVENT_NOT_EDITABLE");
  }

  // Validate active team.
  const team = await Team.findOne({
    _id: data.teamId,
    eventId: data.eventId,
    status: "active",
  });

  if (!team) {
    throw new Error("ACTIVE_TEAM_NOT_FOUND");
  }

  // Validate round configuration.
  const round = await RoundConfig.findOne({
    eventId: data.eventId,
    roundNumber: data.roundNumber,
  });

  if (!round || !["draft", "configured"].includes(round.status)) {
    throw new Error("ROUND_NOT_EDITABLE");
  }

  // Validate question count.
  if (data.questions.length === 0) {
    throw new Error("QUESTIONS_REQUIRED");
  }

  const questionIds = data.questions.map((question) => question.questionId);

  const sequences = data.questions.map((question) => question.sequence);

  // Prevent duplicate questions.
  if (new Set(questionIds).size !== questionIds.length) {
    throw new Error("DUPLICATE_QUESTION_IDS");
  }

  // Prevent duplicate sequences.
  if (new Set(sequences).size !== sequences.length) {
    throw new Error("DUPLICATE_SEQUENCES");
  }

  // Ensure sequence starts at 1 and has no gaps.
  const sortedSequences = [...sequences].sort((a, b) => a - b);

  const validSequences = sortedSequences.every(
    (sequence, index) => sequence === index + 1,
  );

  if (!validSequences) {
    throw new Error("INVALID_SEQUENCE");
  }

  // Validate required question count.
  const requiredCount =
    round.settings.questionsPerTeam ?? round.settings.questionCount;

  if (data.questions.length !== requiredCount) {
    throw new Error("INCORRECT_QUESTION_COUNT");
  }

  // Resolve correct question model.
  const QuestionModel = getQuestionModel(data.roundNumber);

  const objectIds = questionIds.map((id) => new Types.ObjectId(id));

  // Verify that all questions exist and are active.
  const validQuestions = await QuestionModel.find({
    _id: { $in: objectIds },
    eventId: data.eventId,
    status: "active",
  })
    .select("_id")
    .lean();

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
