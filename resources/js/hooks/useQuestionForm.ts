import { useForm } from "@inertiajs/react";

export function useQuestionForm() {
    const form = useForm({
        title: "",
        description: "",
        questions: [],
    });

    const addQuestion = (type) => {
        form.setData("questions", [
            ...form.data.questions,
            {
                type,
                text: "",
                description: "",
                required: true,
                point: 1,
                order: form.data.questions.length + 1,
                choices: [],
            },
        ]);
    };

    const updateQuestion = (index, key, value) => {
        const q = [...form.data.questions];
        q[index] = { ...q[index], [key]: value };
        form.setData("questions", q);
    };

    const deleteQuestion = (index) => {
        const q = form.data.questions
            .filter((_, i) => i !== index)
            .map((q, i) => ({ ...q, order: i + 1 }));
        form.setData("questions", q);
    };

    const addChoice = (qi) => {
        const q = [...form.data.questions];
        q[qi].choices.push({ text: "", is_correct: false });
        form.setData("questions", q);
    };

    const updateChoice = (qi, ci, text) => {
        const q = [...form.data.questions];
        q[qi].choices[ci].text = text;
        form.setData("questions", q);
    };

    const deleteChoice = (qi, ci) => {
        const q = [...form.data.questions];
        q[qi].choices.splice(ci, 1);
        form.setData("questions", q);
    };

    const setCorrectChoice = (qi, ci) => {
        const q = [...form.data.questions];
        q[qi].choices = q[qi].choices.map((c, i) => ({
            ...c,
            is_correct: i === ci,
        }));
        form.setData("questions", q);
    };

    return {
        form,
        addQuestion,
        updateQuestion,
        deleteQuestion,
        addChoice,
        updateChoice,
        deleteChoice,
        setCorrectChoice,
    };
}
