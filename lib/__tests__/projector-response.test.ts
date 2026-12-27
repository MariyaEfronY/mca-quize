import { describe, it, expect } from "vitest";

import { formatProjectorQuestion } from "@/lib/projector-response";

describe("Projector Question Security", () => {
  const question = {
    _id: "question123",

    questionNumber: 1,

    questionType: "text",

    text: "Which is a JavaScript library?",

    marks: 10,

    correctOption: "A",

    options: [
      {
        label: "A",
        type: "text",
        text: "React",
      },
      {
        label: "B",
        type: "text",
        text: "Python",
      },
      {
        label: "C",
        type: "text",
        text: "Java",
      },
      {
        label: "D",
        type: "text",
        text: "C++",
      },
    ],
  };

  it("should hide correct answer before reveal", () => {
    const result = formatProjectorQuestion(question, 1, false);

    if (result === null) {
      throw new Error("Projector response unexpectedly returned null");
    }

    expect(result).not.toHaveProperty("correctOption");
  });

  it("should reveal correct answer after organizer action", () => {
    const result = formatProjectorQuestion(question, 1, true);

    if (result === null) {
      throw new Error("Projector response unexpectedly returned null");
    }

    expect(result).toHaveProperty("correctOption", "A");
  });

  it("should return four options", () => {
    const result = formatProjectorQuestion(question, 1, false);

    if (result === null) {
      throw new Error("Projector response unexpectedly returned null");
    }

    expect("options" in result ? result.options : undefined).toHaveLength(4);
  });

  it("should not expose expected answer before reveal in Round 2", () => {
    const round2Question = {
      ...question,
      expectedAnswer: "React",
    };

    const result = formatProjectorQuestion(round2Question, 2, false);

    if (result === null) {
      throw new Error("Projector response unexpectedly returned null");
    }

    expect(result).not.toHaveProperty("expectedAnswer");
  });

  it("should expose expected answer after reveal in Round 2", () => {
    const round2Question = {
      ...question,
      expectedAnswer: "React",
    };

    const result = formatProjectorQuestion(round2Question, 2, true);

    if (result === null) {
      throw new Error("Projector response unexpectedly returned null");
    }

    expect(result).toHaveProperty("expectedAnswer", "React");
  });
});
