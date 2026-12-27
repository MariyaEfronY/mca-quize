import mongoose, { Schema, Model, Document, Types } from "mongoose";
import {
  IQuestionContent,
  IQuestionOption,
  QuestionContentSchema,
  QuestionOptionSchema,
  isValidContent,
  validateFourOptions,
} from "./QuestionCommon";

export interface IRound2Question extends Document {
  eventId: Types.ObjectId;
  roundConfigId: Types.ObjectId;
  questionNumber: number;
  question: IQuestionContent;
  options: IQuestionOption[];
  correctOption: "A" | "B" | "C" | "D";
  expectedAnswer: string;
  marks: number;
  status: "draft" | "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const Round2QuestionSchema = new Schema<IRound2Question>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    roundConfigId: {
      type: Schema.Types.ObjectId,
      ref: "RoundConfig",
      required: true,
    },
    questionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    question: {
      type: QuestionContentSchema,
      required: true,
      validate: {
        validator: isValidContent,
        message: "Invalid question content.",
      },
    },
    options: {
      type: [QuestionOptionSchema],
      required: true,
      validate: {
        validator: validateFourOptions,
        message: "Exactly four valid options A, B, C and D are required.",
      },
    },
    correctOption: {
      type: String,
      enum: ["A", "B", "C", "D"],
      required: true,
    },
    expectedAnswer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    marks: {
      type: Number,
      required: true,
      min: 0,
      default: 10,
    },
    status: {
      type: String,
      enum: ["draft", "active", "archived"],
      default: "draft",
    },
  },
  { timestamps: true },
);

Round2QuestionSchema.index({ eventId: 1, questionNumber: 1 }, { unique: true });

Round2QuestionSchema.index({
  eventId: 1,
  roundConfigId: 1,
  status: 1,
});

const Round2Question: Model<IRound2Question> =
  mongoose.models.Round2Question ||
  mongoose.model<IRound2Question>("Round2Question", Round2QuestionSchema);

export default Round2Question;
