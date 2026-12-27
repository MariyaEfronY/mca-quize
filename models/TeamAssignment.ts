import mongoose, { Schema, Model, Types } from "mongoose";

export type AssignmentRound = 1 | 2 | 3;

export type QuestionModelName =
  | "Round1Question"
  | "Round2Question"
  | "Round3Question";

export type AssignmentStatus = "draft" | "assigned" | "locked" | "completed";

export interface IAssignedQuestion {
  questionId: Types.ObjectId;
  sequence: number;
}

export interface ITeamAssignment {
  eventId: Types.ObjectId;
  teamId: Types.ObjectId;

  roundNumber: AssignmentRound;

  questionModel: QuestionModelName;

  questions: IAssignedQuestion[];

  status: AssignmentStatus;

  assignedAt?: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

const AssignedQuestionSchema = new Schema<IAssignedQuestion>(
  {
    questionId: {
      type: Schema.Types.ObjectId,
      required: true,
    },

    sequence: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  {
    _id: false,
  },
);

const TeamAssignmentSchema = new Schema<ITeamAssignment>(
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

    roundNumber: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },

    questionModel: {
      type: String,
      enum: ["Round1Question", "Round2Question", "Round3Question"],
      required: true,
    },

    questions: {
      type: [AssignedQuestionSchema],
      required: true,

      validate: [
        {
          validator: (questions: IAssignedQuestion[]) => questions.length > 0,
          message: "At least one question must be assigned.",
        },

        {
          validator: (questions: IAssignedQuestion[]) => {
            const ids = questions.map((q) => q.questionId.toString());

            return new Set(ids).size === ids.length;
          },
          message: "Duplicate question IDs are not allowed.",
        },

        {
          validator: (questions: IAssignedQuestion[]) => {
            const sequences = questions.map((q) => q.sequence);

            return new Set(sequences).size === sequences.length;
          },
          message: "Duplicate question sequences are not allowed.",
        },
      ],
    },

    status: {
      type: String,
      enum: ["draft", "assigned", "locked", "completed"],
      default: "draft",
    },

    assignedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

TeamAssignmentSchema.index(
  {
    eventId: 1,
    teamId: 1,
    roundNumber: 1,
  },
  {
    unique: true,
  },
);

TeamAssignmentSchema.index({
  eventId: 1,
  roundNumber: 1,
  status: 1,
});

const TeamAssignment: Model<ITeamAssignment> =
  mongoose.models.TeamAssignment ||
  mongoose.model<ITeamAssignment>("TeamAssignment", TeamAssignmentSchema);

export default TeamAssignment;
