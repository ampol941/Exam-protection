import { useForm } from "@inertiajs/react";

export function useQuestionForm() {
    const form = useForm({
        title: "",
        description: "",
        shuffle_questions: true,
        shuffle_choices: true,
        time_limit_minutes: 60 as number | "",
        show_score_immediately: true,
        allow_answer_review: false,
        allow_exam_review: true,
        pass_score: '' as number | '',
        max_retakes: 1 as number | '',
        classroom_ids: [] as number[],
        course_id: null as number | null,
        questions: [] as any[],
    });

    const addQuestion = (type: "choice" | "answer") => {
        const baseQuestion: any = {
            type,
            question_type: type,
            text: "",
            description: "",
            image_url: null,
            required: true,
            point: 1,
            order: form.data.questions.length + 1,
        };

        if (type === "choice") {
            baseQuestion.choices = [
                { text: "", is_correct: false },
                { text: "", is_correct: false },
            ];
        } else if (type === "answer") {
            baseQuestion.question_answer = "";
        }

        form.setData("questions", [...form.data.questions, baseQuestion]);
    };

    const updateQuestion = (index: number, key: string, value: any) => {
        const q = [...form.data.questions];
        q[index] = { ...q[index], [key]: value };
        form.setData("questions", q);
    };

    const deleteQuestion = (index: number) => {
        const q = form.data.questions
            .filter((_, i) => i !== index)
            .map((item, i) => ({ ...item, order: i + 1 }));
        form.setData("questions", q);
    };

    const addChoice = (qi: number) => {
        const q = [...form.data.questions];
        const qType = q[qi].type ?? q[qi].question_type;
        if (qType !== "choice") return;
        if (q[qi].choices.length >= 10) return;
        q[qi].choices = [...q[qi].choices, { text: "", is_correct: false }];
        form.setData("questions", q);
    };

    const updateChoice = (qi: number, ci: number, text: string) => {
        const q = [...form.data.questions];
        const qType = q[qi].type ?? q[qi].question_type;
        if (qType !== "choice") return;
        q[qi].choices = q[qi].choices.map((c: any, idx: number) =>
            idx === ci ? { ...c, text } : c
        );
        form.setData("questions", q);
    };

    const deleteChoice = (qi: number, ci: number) => {
        const q = [...form.data.questions];
        const qType = q[qi].type ?? q[qi].question_type;
        if (qType !== "choice") return;
        q[qi].choices = q[qi].choices.filter((_: any, idx: number) => idx !== ci);
        form.setData("questions", q);
    };

    const setCorrectChoice = (qi: number, ci: number) => {
        const q = [...form.data.questions];
        const qType = q[qi].type ?? q[qi].question_type;
        if (qType !== "choice") return;
        q[qi].choices = q[qi].choices.map((c: any, i: number) => ({
            ...c,
            is_correct: i === ci,
        }));
        form.setData("questions", q);
    };

    const updateCorrectAnswer = (qi: number, value: string) => {
        const q = [...form.data.questions];
        const qType = q[qi].type ?? q[qi].question_type;
        if (qType !== "answer") return;
        q[qi].question_answer = value;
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
        updateCorrectAnswer,
    };
}
