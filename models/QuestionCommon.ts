import { Schema } from "mongoose";

// ==========================================
// TYPES
// ==========================================

export type ContentType = "text" | "image" | "text_image";

export type OptionKey = "A" | "B" | "C" | "D";

export type MediaMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/gif";

export interface IQuestionMedia {
  s3Key: string;
  contentType: MediaMimeType;
  fileName: string;
  fileSize: number;
}

export interface IQuestionContent {
  type: ContentType;
  text?: string;
  image?: IQuestionMedia | null;
}

export interface IQuestionOption extends IQuestionContent {
  optionKey: OptionKey;
}

// ==========================================
// MEDIA SCHEMA
// ==========================================

export const QuestionMediaSchema = new Schema<IQuestionMedia>(
  {
    s3Key: {
      type: String,
      required: true,
      trim: true,
    },

    contentType: {
      type: String,
      enum: ["image/jpeg", "image/png", "image/webp", "image/gif"],
      required: true,
    },

    fileName: {
      type: String,
      required: true,
      trim: true,
    },

    fileSize: {
      type: Number,
      required: true,
      min: 1,
      max: 5 * 1024 * 1024,
    },
  },
  {
    _id: false,
  },
);

// ==========================================
// QUESTION CONTENT SCHEMA
// ==========================================

export const QuestionContentSchema = new Schema<IQuestionContent>(
  {
    type: {
      type: String,
      enum: ["text", "image", "text_image"],
      required: true,
    },

    text: {
      type: String,
      trim: true,
      default: "",
    },

    image: {
      type: QuestionMediaSchema,
      default: null,
    },
  },
  {
    _id: false,
  },
);

// ==========================================
// QUESTION OPTION SCHEMA
// ==========================================

export const QuestionOptionSchema = new Schema<IQuestionOption>(
  {
    optionKey: {
      type: String,
      enum: ["A", "B", "C", "D"],
      required: true,
    },

    type: {
      type: String,
      enum: ["text", "image", "text_image"],
      required: true,
    },

    text: {
      type: String,
      trim: true,
      default: "",
    },

    image: {
      type: QuestionMediaSchema,
      default: null,
    },
  },
  {
    _id: false,
  },
);

// ==========================================
// MEDIA VALIDATION
// ==========================================

export function isValidMedia(
  media: IQuestionMedia | null | undefined,
): boolean {
  if (!media) return false;

  const allowedMimeTypes: MediaMimeType[] = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ];

  return (
    typeof media.s3Key === "string" &&
    media.s3Key.trim().length > 0 &&
    allowedMimeTypes.includes(media.contentType) &&
    typeof media.fileName === "string" &&
    media.fileName.trim().length > 0 &&
    Number.isInteger(media.fileSize) &&
    media.fileSize > 0 &&
    media.fileSize <= 5 * 1024 * 1024
  );
}

// ==========================================
// QUESTION CONTENT VALIDATION
// ==========================================

export function isValidContent(content: IQuestionContent): boolean {
  if (!content || !content.type) return false;

  const hasText =
    typeof content.text === "string" && content.text.trim().length > 0;

  const hasImage = isValidMedia(content.image);

  switch (content.type) {
    case "text":
      return hasText && !content.image;

    case "image":
      return !hasText && hasImage;

    case "text_image":
      return hasText && hasImage;

    default:
      return false;
  }
}

// ==========================================
// FOUR OPTIONS VALIDATION
// ==========================================

export function validateFourOptions(options: IQuestionOption[]): boolean {
  if (!Array.isArray(options) || options.length !== 4) {
    return false;
  }

  const requiredKeys: OptionKey[] = ["A", "B", "C", "D"];

  const keys = options.map((option) => option?.optionKey);

  const hasAllKeys =
    new Set(keys).size === 4 && requiredKeys.every((key) => keys.includes(key));

  if (!hasAllKeys) return false;

  return options.every((option) => isValidContent(option));
}

// ==========================================
// COMPLETE QUESTION VALIDATION
// ==========================================

export function validateQuestionContent(question: IQuestionContent): boolean {
  return isValidContent(question);
}
