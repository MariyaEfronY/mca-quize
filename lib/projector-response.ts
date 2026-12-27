import type {
  IQuestionContent,
  IQuestionOption,
} from "@/models/QuestionCommon";

import type { Types } from "mongoose";

interface ProjectorQuestion {
  _id: Types.ObjectId;
  questionNumber: number;

  question: IQuestionContent;
  options: IQuestionOption[];

  correctOption: "A" | "B" | "C" | "D";
  expectedAnswer: string;
  marks: number;
}

interface ProjectorResponseOption {
  label: string;
  type: string;
  text: string | null;
  media: IQuestionOption["image"];
}

export function formatProjectorQuestion(
  question: ProjectorQuestion | null,
  roundNumber: 1 | 2 | 3,
  answerRevealed: boolean,
) {
  if (!question) {
    return null;
  }

  const common = {
    _id: String(question._id),

    questionNumber: question.questionNumber,

    questionType: question.question.type,

    text: question.question.text ?? null,

    media: question.question.image ?? null,

    marks: question.marks,
  };

  const formattedOptions: ProjectorResponseOption[] = (
    question.options ?? []
  ).map((option) => ({
    label: option.optionKey,
    type: option.type,
    text: option.text ?? null,
    media: option.image ?? null,
  }));

  // Round 1: Visual quiz.
  if (roundNumber === 1) {
    return {
      ...common,

      options: formattedOptions,

      ...(answerRevealed ? { correctOption: question.correctOption } : {}),
    };
  }

  // Round 2: Rapid fire.
  if (roundNumber === 2) {
    return {
      ...common,

      ...(answerRevealed ? { expectedAnswer: question.expectedAnswer } : {}),
    };
  }

  // Round 3: Final round.
  return {
    ...common,

    options: formattedOptions,

    ...(answerRevealed ? { expectedAnswer: question.expectedAnswer } : {}),
  };
}
