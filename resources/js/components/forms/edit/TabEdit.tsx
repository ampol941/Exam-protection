import { Box, Paper, TextField, Button, Stack, Typography } from '@mui/material';
import AddIcon from "@mui/icons-material/Add";
import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { useForm } from "@inertiajs/react";
import QuestionItem from "./QuestionItem";
import { update } from "@/actions/App/Http/Controllers/FormController"; // Wayfinder

export default function TabEdit({ formData }) {
    const form = useForm({
        id: formData.id,
        title: formData.title,
        description: formData.description,
        questions: formData.questions,
    });

    // ---------------- ADD QUESTION ----------------
    const addQuestion = () => {
        const next = [...form.data.questions];

        next.push({
            id: null,
            type: "multiple_choice",
            text: "",
            description: "",
            required: true,
            point: 1.0,
            order: next.length + 1,
            choices: [],
        });

        form.setData("questions", next);
    };

    // ---------------- DRAG SORT ----------------
    const handleDragEnd = ({ source, destination }) => {
        if (!destination) return;

        const items = [...form.data.questions];
        const [moved] = items.splice(source.index, 1);
        items.splice(destination.index, 0, moved);

        const reordered = items.map((q, i) => ({ ...q, order: i + 1 }));

        form.setData("questions", reordered);
    };

    // ---------------- SUBMIT ----------------
    const handleSubmit = () => {
        form.put(update(form.data.id).url, {
            preserveScroll: true,
        });

    };

    return (
        <>
            {/* FORM HEADER */}
            <Paper sx={{ p: 4, borderTop: "8px solid #673ab7", borderRadius: 3 }}>
                <TextField
                    fullWidth
                    required
                    variant="standard"
                    label="ชื่อแบบฟอร์ม"
                    value={form.data.title}
                    onChange={(e) => form.setData("title", e.target.value)}
                    error={!!form.errors.title}
                    helperText={form.errors.title}
                    sx={{ mb: 2 }}
                />

                <TextField
                    fullWidth
                    variant="standard"
                    label="คำอธิบาย"
                    value={form.data.description}
                    onChange={(e) => form.setData("description", e.target.value)}
                    error={!!form.errors.description}
                    helperText={form.errors.description}
                />
            </Paper>

            {/* QUESTIONS */}
            <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="questions">
                    {(provided) => (
                        <div ref={provided.innerRef} {...provided.droppableProps}>
                            {form.data.questions.map((question, index) => (
                                <QuestionItem
                                    key={question.id ?? `new-${index}`}
                                    qIndex={index}
                                    question={question}
                                    form={form}
                                />
                            ))}

                            {provided.placeholder}
                        </div>
                    )}
                </Droppable>
            </DragDropContext>

            {/* ADD QUESTION */}
            <Box sx={{ textAlign: "center", mt: 4 }}>
                {form.errors?.questions && (
                    <Typography sx={{ color: "red", mt: 1, fontSize: 13 }}>
                        {form.errors.questions}
                    </Typography>
                )}
                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={addQuestion}
                >
                    เพิ่มคำถามแบบเลือกตอบ
                </Button>
            </Box>

            {/* SAVE */}
            <Box sx={{ textAlign: "center", mt: 4 }}>
                <Button
                    variant="contained"
                    size="large"
                    color="success"
                    onClick={handleSubmit}
                    disabled={form.processing}
                >
                    บันทึกแบบฟอร์ม
                </Button>
            </Box>
        </>
    );
}
