import mongoose, { Schema, Model, Types } from "mongoose";

export type LiveSessionStatus = "idle" | "running" | "paused" | "completed";

export type LiveQuestionModel =
  | "Round1Question"
  | "Round2Question"
  | "Round3Question";

export type LiveRoundNumber = 1 | 2 | 3;

export interface ILiveTimer {
  durationSeconds: number;
  startedAt?: Date;
  pausedAt?: Date | null;
  totalPausedSeconds: number;
  isActive: boolean;
}

export interface ILiveSession {
  eventId: Types.ObjectId;
  roundNumber: LiveRoundNumber;

  currentTeamId?: Types.ObjectId;

  currentQuestionId?: Types.ObjectId;
  questionModel?: LiveQuestionModel;
  currentQuestionSequence: number;

  status: LiveSessionStatus;
  answerRevealed: boolean;

  timer: ILiveTimer;

  startedAt?: Date;
  completedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

const LiveTimerSchema = new Schema<ILiveTimer>(
  {
    durationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    pausedAt: {
      type: Date,
      default: null,
    },

    totalPausedSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  },
);

const LiveSessionSchema = new Schema<ILiveSession>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },

    roundNumber: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },

    currentTeamId: {
      type: Schema.Types.ObjectId,
      ref: "Team",
    },

    currentQuestionId: {
      type: Schema.Types.ObjectId,
    },

    questionModel: {
      type: String,
      enum: ["Round1Question", "Round2Question", "Round3Question"],
    },

    currentQuestionSequence: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: ["idle", "running", "paused", "completed"],
      default: "idle",
    },

    answerRevealed: {
      type: Boolean,
      default: false,
    },

    timer: {
      type: LiveTimerSchema,
      default: () => ({}),
    },

    startedAt: {
      type: Date,
    },

    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

LiveSessionSchema.index(
  {
    eventId: 1,
    roundNumber: 1,
  },
  {
    unique: true,
  },
);

LiveSessionSchema.index({
  eventId: 1,
  status: 1,
});

const LiveSession: Model<ILiveSession> =
  mongoose.models.LiveSession ||
  mongoose.model<ILiveSession>("LiveSession", LiveSessionSchema);

export default LiveSession;
