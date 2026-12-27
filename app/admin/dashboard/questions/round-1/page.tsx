import QuestionRoundManager from "../components/QuestionRoundManager";

export default function Round1Page() {
    return (
        <QuestionRoundManager
            roundNumber={1}
            title="Visual Quiz"
            subtitle="Manage Round 1 questions, images, options and answers."
        />
    );
}