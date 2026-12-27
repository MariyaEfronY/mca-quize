import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface ITeamMember {
  name: string;
  registrationNumber: string;
  email?: string;
  department?: string;
}

export interface ITeam extends Document {
  eventId: Types.ObjectId;

  teamName: string;
  teamCode: string;

  members: ITeamMember[];

  teamOrder: number;

  status: "active" | "inactive";

  createdAt: Date;
  updatedAt: Date;
}

const TeamMemberSchema = new Schema<ITeamMember>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },

    department: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    _id: true,
  },
);

const TeamSchema = new Schema<ITeam>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },

    teamName: {
      type: String,
      required: true,
      trim: true,
    },

    teamCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    members: {
      type: [TeamMemberSchema],
      validate: {
        validator: (members: ITeamMember[]) => members.length > 0,
        message: "A team must contain at least one member.",
      },
    },

    teamOrder: {
      type: Number,
      required: true,
      min: 1,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  {
    timestamps: true,
  },
);

// Team code must be unique within an event.
TeamSchema.index(
  {
    eventId: 1,
    teamCode: 1,
  },
  {
    unique: true,
  },
);

// Team order must be unique within an event.
TeamSchema.index(
  {
    eventId: 1,
    teamOrder: 1,
  },
  {
    unique: true,
  },
);

const Team: Model<ITeam> =
  mongoose.models.Team || mongoose.model<ITeam>("Team", TeamSchema);

export default Team;
