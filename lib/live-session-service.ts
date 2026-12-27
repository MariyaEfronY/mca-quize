import "server-only";

import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import LiveSession from "@/models/LiveSession";
import TeamAssignment from "@/models/TeamAssignment";
import RoundConfig from "@/models/RoundConfig";

import type { RoundNumber } from "@/lib/round-types";

import { getRemainingSeconds } from "@/lib/timer";

// Re-export for other modules that import from live-session-service
export { getRemainingSeconds };

// Re-export the shared type
export type { RoundNumber };

export async function getTeamAssignment(
  eventId: string,
  teamId: string,
  roundNumber: RoundNumber,
) {
  await connectDB();

  if (
    !mongoose.Types.ObjectId.isValid(eventId) ||
    !mongoose.Types.ObjectId.isValid(teamId)
  ) {
    throw new Error("INVALID_ID");
  }

  const assignment = await TeamAssignment.findOne({
    eventId,
    teamId,
    roundNumber,
    status: "locked",
  }).lean();

  if (!assignment) {
    throw new Error("LOCKED_ASSIGNMENT_NOT_FOUND");
  }

  return assignment;
}

export async function getRoundConfiguration(
  eventId: string,
  roundNumber: RoundNumber,
) {
  await connectDB();

  const config = await RoundConfig.findOne({
    eventId,
    roundNumber,
    status: "published",
  }).lean();

  if (!config) {
    throw new Error("ROUND_NOT_PUBLISHED");
  }

  return config;
}

export function getQuestionModel(roundNumber: RoundNumber) {
  const models = {
    1: "Round1Question",
    2: "Round2Question",
    3: "Round3Question",
  } as const;

  return models[roundNumber];
}
