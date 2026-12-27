import mongoose, { Schema, Model, Document, Types } from "mongoose";
import {
  IQuestionContent,
  IQuestionOption,
  QuestionContentSchema,
  QuestionOptionSchema,
  isValidContent,
  validateFourOptions,
} from "./QuestionCommon";

export interface IRound1Question extends Document {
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

const Round1QuestionSchema = new Schema<IRound1Question>(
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
        message: "Invalid question content. Check its text and image.",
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

Round1QuestionSchema.index({ eventId: 1, questionNumber: 1 }, { unique: true });

Round1QuestionSchema.index({
  eventId: 1,
  roundConfigId: 1,
  status: 1,
});

const Round1Question: Model<IRound1Question> =
  mongoose.models.Round1Question ||
  mongoose.model<IRound1Question>("Round1Question", Round1QuestionSchema);

export default Round1Question;
