import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type AnswerStatus = "correct" | "wrong" | "skipped" | "unanswered";

export type SelectedOption = "A" | "B" | "C" | "D";

export interface IAnswerRecord extends Document {
  eventId: Types.ObjectId;
  teamId: Types.ObjectId;
  roundNumber: 1 | 2 | 3;

  questionId: Types.ObjectId;

  questionModel: "Round1Question" | "Round2Question" | "Round3Question";

  // Option selected by the organizer on behalf of the team
  selectedOption?: SelectedOption | null;

  // Automatically calculated by the backend
  answerStatus: AnswerStatus;

  awardedMarks: number;

  evaluatedBy?: Types.ObjectId;
  evaluatedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const AnswerRecordSchema = new Schema<IAnswerRecord>(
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
      index: true,
    },

    roundNumber: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },

    questionId: {
      type: Schema.Types.ObjectId,
      required: true,
    },

    questionModel: {
      type: String,
      enum: ["Round1Question", "Round2Question", "Round3Question"],
      required: true,
    },

    selectedOption: {
      type: String,
      enum: ["A", "B", "C", "D"],
      default: null,
    },

    answerStatus: {
      type: String,
      enum: ["correct", "wrong", "skipped", "unanswered"],
      required: true,
      default: "unanswered",
    },

    awardedMarks: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    evaluatedBy: {
      type: Schema.Types.ObjectId,
      ref: "EventAdmin",
      default: null,
    },

    evaluatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

AnswerRecordSchema.index(
  {
    eventId: 1,
    teamId: 1,
    roundNumber: 1,
    questionId: 1,
  },
  {
    unique: true,
  },
);

AnswerRecordSchema.index({
  eventId: 1,
  roundNumber: 1,
  teamId: 1,
});

const AnswerRecord: Model<IAnswerRecord> =
  mongoose.models.AnswerRecord ||
  mongoose.model<IAnswerRecord>("AnswerRecord", AnswerRecordSchema);

export default AnswerRecord;
