import mongoose, { Schema, Document, Types } from "mongoose";

export type RoundNumber = 1 | 2 | 3;

export type RoundStatus = "draft" | "configured" | "published" | "completed";

export interface IRoundConfig extends Document {
  eventId: Types.ObjectId;
  roundNumber: RoundNumber;
  roundName: string;
  description?: string;

  settings: {
    teamTimeLimitSeconds: number | null;
    allowSkip: boolean;
    allowPause: boolean;
    showAnswerAfterQuestion: boolean;
  };

  status: RoundStatus;
  createdAt: Date;
  updatedAt: Date;
}

const RoundConfigSchema = new Schema<IRoundConfig>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },

    roundNumber: {
      type: Number,
      required: true,
      enum: [1, 2, 3],
    },

    roundName: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    settings: {
      teamTimeLimitSeconds: {
        type: Number,
        default: null,
        min: 1,
      },

      allowSkip: {
        type: Boolean,
        default: false,
      },

      allowPause: {
        type: Boolean,
        default: false,
      },

      showAnswerAfterQuestion: {
        type: Boolean,
        default: true,
      },
    },

    status: {
      type: String,
      enum: ["draft", "configured", "published", "completed"],
      default: "draft",
    },
  },
  {
    timestamps: true,
  },
);

RoundConfigSchema.index({ eventId: 1, roundNumber: 1 }, { unique: true });

const RoundConfig =
  mongoose.models.RoundConfig ||
  mongoose.model<IRoundConfig>("RoundConfig", RoundConfigSchema);

export default RoundConfig;
