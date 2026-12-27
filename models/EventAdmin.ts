import mongoose, { Schema, Model, Types } from "mongoose";
import bcrypt from "bcryptjs";

export type AdminRole = "super_admin" | "event_admin";

export interface IEventAdmin {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
  eventId?: Types.ObjectId;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;

  comparePassword(candidatePassword: string): Promise<boolean>;
}

const EventAdminSchema = new Schema<IEventAdmin>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },

    role: {
      type: String,
      enum: ["super_admin", "event_admin"],
      default: "event_admin",
      required: true,
    },

    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Hash password before saving
EventAdminSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  const salt = await bcrypt.genSalt(12);

  this.password = await bcrypt.hash(this.password, salt);
});

// Compare login password
EventAdminSchema.methods.comparePassword = async function (
  candidatePassword: string,
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// Event admin lookup index
EventAdminSchema.index({
  eventId: 1,
  role: 1,
});

// Export model
const EventAdmin: Model<IEventAdmin> =
  mongoose.models.EventAdmin ||
  mongoose.model<IEventAdmin>("EventAdmin", EventAdminSchema);

export default EventAdmin;
