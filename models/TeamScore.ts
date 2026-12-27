import mongoose, { Schema, Model, Types } from "mongoose";

// Individual round score interface
export interface IRoundScore {
  roundNumber: 1 | 2 | 3;
  totalMarks: number;
  correctAnswers: number;
  wrongAnswers: number;
  skippedAnswers: number;
  unansweredQuestions: number;
  evaluatedQuestions: number;
}

// Team score interface
export interface ITeamScore {
  eventId: Types.ObjectId;
  teamId: Types.ObjectId;
  roundScores: IRoundScore[];
  totalMarks: number;
  createdAt?: Date;
  updatedAt?: Date;
}

// Default score for all three rounds
const defaultRoundScores = (): IRoundScore[] => [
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

// Round score schema
const RoundScoreSchema = new Schema<IRoundScore>(
  {
    roundNumber: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },

    totalMarks: {
      type: Number,
      default: 0,
    },

    correctAnswers: {
      type: Number,
      default: 0,
    },

    wrongAnswers: {
      type: Number,
      default: 0,
    },

    skippedAnswers: {
      type: Number,
      default: 0,
    },

    unansweredQuestions: {
      type: Number,
      default: 0,
    },

    evaluatedQuestions: {
      type: Number,
      default: 0,
    },
  },
  {
    _id: false,
  },
);

// Main Team Score Schema
const TeamScoreSchema = new Schema<ITeamScore>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },

    teamId: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },

    roundScores: {
      type: [RoundScoreSchema],
      default: defaultRoundScores,
      validate: {
        validator: (scores: IRoundScore[]) => {
          const roundNumbers = scores.map((score) => score.roundNumber);

          return (
            scores.length === 3 &&
            new Set(roundNumbers).size === 3 &&
            [1, 2, 3].every((round) =>
              roundNumbers.includes(round as 1 | 2 | 3),
            )
          );
        },
        message:
          "Exactly one score entry for each of the three rounds is required.",
      },
    },

    totalMarks: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  },
);

// Prevent duplicate team score records for the same event
TeamScoreSchema.index(
  {
    eventId: 1,
    teamId: 1,
  },
  {
    unique: true,
  },
);

// Leaderboard sorting index
TeamScoreSchema.index({
  eventId: 1,
  totalMarks: -1,
});

// Export model
const TeamScore: Model<ITeamScore> =
  mongoose.models.TeamScore ||
  mongoose.model<ITeamScore>("TeamScore", TeamScoreSchema);

export default TeamScore;
