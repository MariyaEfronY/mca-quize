import mongoose, { Schema, Document, Model } from "mongoose";

export interface IEvent extends Document {
  eventName: string;
  eventCode: string;
  description?: string;
  eventDate?: Date;

  status: "draft" | "published" | "ongoing" | "completed";

  totalRounds: number;

  createdAt: Date;
  updatedAt: Date;
}

const EventSchema = new Schema<IEvent>(
  {
    eventName: {
      type: String,
      required: true,
      trim: true,
    },

    eventCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    eventDate: {
      type: Date,
      default: null,
    },

    status: {
      type: String,
      enum: ["draft", "published", "ongoing", "completed"],
      default: "draft",
    },

    totalRounds: {
      type: Number,
      default: 3,
      min: 1,
      max: 3,
    },
  },
  {
    timestamps: true,
  },
);

const Event: Model<IEvent> =
  mongoose.models.Event || mongoose.model<IEvent>("Event", EventSchema);

export default Event;
