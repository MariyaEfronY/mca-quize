import mongoose, { Document, Model, Schema } from "mongoose";

export interface IAuditLog extends Document {
  eventId?: mongoose.Types.ObjectId;

  adminId: mongoose.Types.ObjectId;

  action: string;

  resourceType: string;

  resourceId?: string;

  description: string;

  metadata?: Record<string, unknown>;

  ipAddress?: string;

  userAgent?: string;

  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      default: null,
      index: true,
    },

    adminId: {
      type: Schema.Types.ObjectId,
      ref: "EventAdmin",
      required: true,
      index: true,
    },

    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    resourceType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    resourceId: {
      type: String,
      default: null,
    },

    description: {
      type: String,
      required: true,
      maxlength: 500,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },

    ipAddress: {
      type: String,
      default: null,
    },

    userAgent: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
  },
);

AuditLogSchema.index({
  eventId: 1,
  createdAt: -1,
});

AuditLogSchema.index({
  adminId: 1,
  createdAt: -1,
});

const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog ||
  mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);

export default AuditLog;
