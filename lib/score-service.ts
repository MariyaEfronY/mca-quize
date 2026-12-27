import "server-only";

import connectDB from "@/lib/mongodb";

import AnswerRecord from "@/models/AnswerRecord";
import TeamScore from "@/models/TeamScore";
import Team from "@/models/Team";

interface RoundScore {
  roundNumber: 1 | 2 | 3;
  totalMarks: number;
  correctAnswers: number;
  wrongAnswers: number;
  skippedAnswers: number;
  unansweredQuestions: number;
  evaluatedQuestions: number;
}

function createEmptyRoundScores(): RoundScore[] {
  return [
    {
      roundNumber: 1,
      totalMarks: 0,
      correctAnswers: 0,
      wrongAnswers: 0,
      skippedAnswers: 0,
      unansweredQuestions: 0,
      evaluatedQuestions: 0,
    },
    {
      roundNumber: 2,
      totalMarks: 0,
      correctAnswers: 0,
      wrongAnswers: 0,
      skippedAnswers: 0,
      unansweredQuestions: 0,
      evaluatedQuestions: 0,
    },
    {
      roundNumber: 3,
      totalMarks: 0,
      correctAnswers: 0,
      wrongAnswers: 0,
      skippedAnswers: 0,
      unansweredQuestions: 0,
      evaluatedQuestions: 0,
    },
  ];
}

export async function recalculateTeamScore(eventId: string, teamId: string) {
  await connectDB();

  const team = await Team.findOne({
    _id: teamId,
    eventId,
  });

  if (!team) {
    throw new Error("Team not found for this event");
  }

  const answers = await AnswerRecord.find({
    eventId,
    teamId,
  }).lean();

  const roundScores = createEmptyRoundScores();

  for (const answer of answers) {
    const roundScore = roundScores.find(
      (item) => item.roundNumber === answer.roundNumber,
    );

    if (!roundScore) continue;

    roundScore.totalMarks += answer.awardedMarks || 0;

    if (answer.answerStatus === "correct") {
      roundScore.correctAnswers += 1;
    }

    if (answer.answerStatus === "wrong") {
      roundScore.wrongAnswers += 1;
    }

    if (answer.answerStatus === "skipped") {
      roundScore.skippedAnswers += 1;
    }

    if (answer.answerStatus === "unanswered") {
      roundScore.unansweredQuestions += 1;
    }

    if (answer.evaluatedAt) {
      roundScore.evaluatedQuestions += 1;
    }
  }

  const totalMarks = roundScores.reduce(
    (total, round) => total + round.totalMarks,
    0,
  );

  const score = await TeamScore.findOneAndUpdate(
    {
      eventId,
      teamId,
    },
    {
      $set: {
        eventId,
        teamId,
        roundScores,
        totalMarks,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  );

  return score;
}

export async function recalculateEventScores(eventId: string) {
  await connectDB();

  const teams = await Team.find({
    eventId,
  }).select("_id");

  const results = [];

  for (const team of teams) {
    const score = await recalculateTeamScore(eventId, team._id.toString());

    results.push(score);
  }

  return results;
}
