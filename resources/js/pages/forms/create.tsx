import { Box, Paper, TextField, Button, Breadcrumbs, Typography, Tabs, Tab } from '@mui/material';
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { store } from "@/actions/App/Http/Controllers/FormController";

import { useQuestionForm } from "@/hooks/useQuestionForm";
import QuestionCard from "@/components/forms/create/QuestionCard";

import AuthLayout from '@/layouts/AuthLayout';

export default function Create() {
    const {
        form,
        addQuestion,
        updateQuestion,
        deleteQuestion,
        addChoice,
        updateChoice,
        deleteChoice,
        setCorrectChoice,
    } = useQuestionForm();

    const handleSave = () => form.post(store().url);

    return (
        <AuthLayout>
            <Tabs
                sx={{ mb: 4 }}
                centered
                value={0}
                indicatorColor="secondary"
                textColor="inherit"
                variant="fullWidth"
            >
                <Tab label="สร้างแบบทดสอบ" />
            </Tabs>
            {/* Header */}
            <Paper sx={{ p: 4, borderTop: "8px solid #673ab7", borderRadius: 3 }}>
                <TextField
                    fullWidth
                    variant="standard"
                    required
                    label="ชื่อแบบแบบทดสอบ"
                    error={!!form.errors.title}
                    helperText={form.errors.title}
                    onChange={(e) => form.setData("title", e.target.value)}
                    sx={{ mb: 2 }}
                />

                <TextField
                    fullWidth
                    variant="standard"
                    label="คำอธิบาย"
                    value={form.data.description}
                    onChange={(e) => form.setData("description", e.target.value)}
                />
            </Paper>

            {/* DragDrop */}
            <DragDropContext
                onDragEnd={(result) => {
                    if (!result.destination) return;
                    const items = [...form.data.questions];
                    const [moved] = items.splice(result.source.index, 1);
                    items.splice(result.destination.index, 0, moved);
                    form.setData(
                        "questions",
                        items.map((q, i) => ({ ...q, order: i + 1 }))
                    );
                }}
            >
                <Droppable droppableId="droppable">
                    {(provided) => (
                        <div ref={provided.innerRef} {...provided.droppableProps}>
                            {form.data.questions.map((q, qi) => (
                                <Draggable
                                    key={qi}
                                    draggableId={String(qi)}
                                    index={qi}
                                >
                                    {(provided) => (
                                        <QuestionCard
                                            q={q}
                                            qi={qi}
                                            form={form}
                                            provided={provided}
                                            updateQuestion={updateQuestion}
                                            deleteQuestion={deleteQuestion}
                                            addChoice={addChoice}
                                            updateChoice={updateChoice}
                                            deleteChoice={deleteChoice}
                                            setCorrectChoice={setCorrectChoice}
                                        />
                                    )}
                                </Draggable>
                            ))}
                            {provided.placeholder}
                        </div>
                    )}
                </Droppable>
            </DragDropContext>
            <Box sx={{ textAlign: "center", mt: 4 }}>


                {form.errors?.questions && (
                    <Typography sx={{ color: "red", mt: 1, fontSize: 13 }}>
                        {form.errors.questions}
                    </Typography>
                )}
                {/* Add Question */}
                <Box sx={{ textAlign: "center", mt: 4 }}>
                    <Button variant="contained" onClick={() => addQuestion("multiple_choice")}>
                        เพิ่มคำถามแบบเลือกตอบ
                    </Button>
                </Box>
            </Box>
            {/* Save */}
            <Box sx={{ textAlign: "center", mt: 4 }}>
                <Button
                    variant="contained"
                    color="success"
                    size="large"
                    onClick={handleSave}
                    disabled={form.processing}
                >
                    บันทึกแบบแบบทดสอบ
                </Button>
            </Box>
        </AuthLayout>
    );
}
