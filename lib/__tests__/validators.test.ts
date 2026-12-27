import { describe, it, expect } from "vitest";

import {
  createRound1QuestionSchema,
  createRound2QuestionSchema,
  createRound3QuestionSchema,
  teamAssignmentSchema,
} from "@/lib/validators";

describe("BOOTFETE Validation", () => {
  it("should reject empty Round 1 question", () => {
    const result = createRound1QuestionSchema.safeParse({});

    expect(result.success).toBe(false);
  });

  it("should reject empty Round 2 question", () => {
    const result = createRound2QuestionSchema.safeParse({});

    expect(result.success).toBe(false);
  });

  it("should reject empty Round 3 question", () => {
    const result = createRound3QuestionSchema.safeParse({});

    expect(result.success).toBe(false);
  });

  it("should reject empty team assignment", () => {
    const result = teamAssignmentSchema.safeParse({});

    expect(result.success).toBe(false);
  });
});
