import { z } from "zod";

// ==========================================
// COMMON VALIDATORS
// ==========================================

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ID");

export const roundNumberSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);

export const emailSchema = z
  .string()
  .trim()
  .email("Invalid email address")
  .toLowerCase();

// ==========================================
// EVENT VALIDATION
// ==========================================

export const createEventSchema = z.object({
  eventName: z.string().trim().min(3).max(150),

  eventCode: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[A-Z0-9_-]+$/),

  description: z.string().max(1000).optional(),

  eventDate: z.coerce.date(),

  totalRounds: z.number().int().min(1).max(3).default(3),
});

// ==========================================
// TEAM VALIDATION
// ==========================================

export const teamMemberSchema = z.object({
  name: z.string().trim().min(2).max(100),

  registrationNumber: z.string().trim().min(1).max(50),

  email: emailSchema.optional(),

  department: z.string().trim().max(100).optional(),
});

export const createTeamSchema = z.object({
  eventId: objectIdSchema,

  teamName: z.string().trim().min(2).max(100),

  teamCode: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(/^[A-Z0-9_-]+$/),

  members: z.array(teamMemberSchema).min(1).max(10),

  teamOrder: z.number().int().positive(),
});

// ==========================================
// ROUND CONFIGURATION
// ==========================================

export const roundConfigSchema = z.object({
  eventId: objectIdSchema,

  roundNumber: roundNumberSchema,

  roundName: z.string().trim().min(2).max(100),

  description: z.string().max(1000).optional(),

  settings: z.object({
    questionCount: z.number().int().positive(),

    questionsPerTeam: z.number().int().positive().optional(),

    marksPerQuestion: z.number().min(0),

    negativeMarks: z.number().min(0).default(0),

    teamTimeLimitSeconds: z.number().int().positive().optional(),

    allowSkip: z.boolean().default(false),

    allowPause: z.boolean().default(false),

    showAnswerAfterQuestion: z.boolean().default(false),
  }),
});

// ==========================================
// QUESTION MEDIA VALIDATION
// ==========================================

export const mediaSchema = z.object({
  s3Key: z.string().min(1).startsWith("BOOTFETE-2K27/"),

  contentType: z
    .string()
    .regex(/^image\/(jpeg|png|webp|gif)$/, "Unsupported image format"),

  fileName: z.string().min(1).max(255),

  fileSize: z
    .number()
    .positive()
    .max(5 * 1024 * 1024),
});

// ==========================================
// ROUND 1 QUESTION VALIDATION
// ==========================================

export const round1OptionSchema = z
  .object({
    label: z.enum(["A", "B", "C", "D"]),

    type: z.enum(["text", "image", "text_image"]),

    text: z.string().max(1000).optional(),

    media: mediaSchema.optional(),
  })
  .superRefine((option, ctx) => {
    if (
      (option.type === "text" || option.type === "text_image") &&
      !option.text?.trim()
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Option text is required",
        path: ["text"],
      });
    }

    if (
      (option.type === "image" || option.type === "text_image") &&
      !option.media
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Option image is required",
        path: ["media"],
      });
    }
  });

export const createRound1QuestionSchema = z
  .object({
    eventId: objectIdSchema,

    questionNumber: z.number().int().positive(),

    type: z.enum(["text", "image", "text_image"]),

    text: z.string().max(2000).optional(),

    media: mediaSchema.optional(),

    options: z.array(round1OptionSchema).length(4),

    correctOption: z.enum(["A", "B", "C", "D"]),

    marks: z.number().min(0),

    negativeMarks: z.number().min(0).default(0),
  })
  .superRefine((question, ctx) => {
    const labels = question.options.map((option) => option.label);

    if (new Set(labels).size !== 4) {
      ctx.addIssue({
        code: "custom",
        message: "Options must contain unique A, B, C and D labels",
        path: ["options"],
      });
    }

    if (!labels.includes(question.correctOption)) {
      ctx.addIssue({
        code: "custom",
        message: "Correct option must exist in the options",
        path: ["correctOption"],
      });
    }

    if (
      (question.type === "text" || question.type === "text_image") &&
      !question.text?.trim()
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Question text is required",
        path: ["text"],
      });
    }

    if (
      (question.type === "image" || question.type === "text_image") &&
      !question.media
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Question image is required",
        path: ["media"],
      });
    }
  });

// ==========================================
// ROUND 2 QUESTION VALIDATION
// ==========================================

export const createRound2QuestionSchema = z
  .object({
    eventId: objectIdSchema,

    questionNumber: z.number().int().positive(),

    type: z.enum(["text", "image", "text_image"]),

    text: z.string().max(2000).optional(),

    media: mediaSchema.optional(),

    expectedAnswer: z.string().trim().min(1).max(1000),

    marks: z.number().min(0),
  })
  .superRefine((question, ctx) => {
    if (
      (question.type === "text" || question.type === "text_image") &&
      !question.text?.trim()
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Question text is required",
        path: ["text"],
      });
    }

    if (
      (question.type === "image" || question.type === "text_image") &&
      !question.media
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Question image is required",
        path: ["media"],
      });
    }
  });

// ==========================================
// ROUND 3 QUESTION VALIDATION
// ==========================================

export const createRound3QuestionSchema = z.object({
  eventId: objectIdSchema,

  questionNumber: z.number().int().positive(),

  type: z.enum(["text", "image", "text_image"]),

  text: z.string().max(2000).optional(),

  media: mediaSchema.optional(),

  answerType: z.enum(["text", "multiple_choice", "manual"]),

  options: z.array(round1OptionSchema).optional(),

  expectedAnswer: z.string().max(1000).optional(),

  marks: z.number().min(0),

  negativeMarks: z.number().min(0).default(0),
});

// ==========================================
// TEAM QUESTION ASSIGNMENT
// ==========================================

export const teamAssignmentSchema = z
  .object({
    eventId: objectIdSchema,

    teamId: objectIdSchema,

    roundNumber: roundNumberSchema,

    questionModel: z.enum([
      "Round1Question",
      "Round2Question",
      "Round3Question",
    ]),

    questions: z
      .array(
        z.object({
          questionId: objectIdSchema,

          sequence: z.number().int().positive(),
        }),
      )
      .min(1),
  })
  .superRefine((assignment, ctx) => {
    const ids = assignment.questions.map((question) => question.questionId);

    const sequences = assignment.questions.map((question) => question.sequence);

    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate question IDs are not allowed",
        path: ["questions"],
      });
    }

    if (new Set(sequences).size !== sequences.length) {
      ctx.addIssue({
        code: "custom",
        message: "Question sequences must be unique",
        path: ["questions"],
      });
    }
  });

// ==========================================
// ORGANIZER VALIDATION
// ==========================================

export const createAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),

  email: emailSchema,

  password: z.string().min(8).max(100),

  role: z.enum(["super_admin", "event_admin"]),

  eventId: objectIdSchema.optional(),
});

export const adminLoginSchema = z.object({
  email: emailSchema,

  password: z.string().min(8).max(100),
});

// ==========================================
// ANSWER EVALUATION
// ==========================================

export const evaluateAnswerSchema = z.object({
  eventId: objectIdSchema,

  teamId: objectIdSchema,

  roundNumber: roundNumberSchema,

  questionId: objectIdSchema,

  questionModel: z.enum(["Round1Question", "Round2Question", "Round3Question"]),

  answerStatus: z.enum(["correct", "wrong", "skipped", "unanswered"]),
});
