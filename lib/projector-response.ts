export function formatProjectorQuestion(
  question: any,
  roundNumber: number,
  answerRevealed: boolean,
) {
  if (!question) return null;

  const common = {
    _id: question._id,
    questionNumber: question.questionNumber,
    questionType: question.questionType,
    text: question.text || null,
    media: question.media || null,
    marks: question.marks,
  };

  if (roundNumber === 1) {
    return {
      ...common,

      options: (question.options || []).map((option: any) => ({
        label: option.label,
        type: option.type,
        text: option.text || null,
        media: option.media || null,
      })),

      ...(answerRevealed ? { correctOption: question.correctOption } : {}),
    };
  }

  if (roundNumber === 2) {
    return {
      ...common,

      ...(answerRevealed ? { expectedAnswer: question.expectedAnswer } : {}),
    };
  }

  return {
    ...common,

    options: (question.options || []).map((option: any) => ({
      label: option.label,
      type: option.type,
      text: option.text || null,
      media: option.media || null,
    })),

    ...(answerRevealed ? { expectedAnswer: question.expectedAnswer } : {}),
  };
}
