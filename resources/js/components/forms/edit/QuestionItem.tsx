import { Paper, Box, Typography, IconButton, TextField, Button, Chip } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import EditNoteIcon from '@mui/icons-material/EditNote';
import { Draggable } from "@hello-pangea/dnd";
import ChoiceItem from "./ChoiceItem";

export default function QuestionItem({ qIndex, question, form }) {
    const qPath = `questions.${qIndex}`;
    console.log(question)
    const update = (key, value) => {
        const next = [...form.data.questions];
        next[qIndex][key] = value;
        form.setData("questions", next);
    };

    const deleteQuestion = () => {
        const next = form.data.questions.filter((_, i) => i !== qIndex);
        const reordered = next.map((q, i) => ({ ...q, order: i + 1 }));
        form.setData("questions", reordered);
    };

    const addChoice = () => {
        if (question.question_type !== "choice") return;
        console.log(question)
        if (question.choices.length >= 6) return;
        const next = [...form.data.questions];
        next[qIndex].choices.push({
            id: null,
            text: "",
            is_correct: false,
        });
        form.setData("questions", next);
    };

    return (
        <Draggable draggableId={`q-${qIndex}`} index={qIndex}>
            {(provided) => (
                <Paper
                    sx={{ p: 3, mt: 3, borderRadius: 3 }}
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                >

                    <Box
                        sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                        {...provided.dragHandleProps}
                    >
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <Typography variant="h6">คำถาม {question.order}</Typography>

                            <Chip
                                size="small"
                                icon={question.question_type === "choice" ? <RadioButtonCheckedIcon /> : <EditNoteIcon />}
                                label={question.question_type === "choice" ? "เลือกตอบ" : "เขียนตอบ"}
                                color={question.question_type === "choice" ? "primary" : "secondary"}
                                variant="outlined"
                            />
                        </Box>

                        <IconButton onClick={deleteQuestion}>
                            <DeleteIcon />
                        </IconButton>
                    </Box>


                    <TextField
                        fullWidth
                        required
                        label="คำถาม"
                        value={question.text}
                        sx={{ mt: 2 }}
                        onChange={(e) => update("text", e.target.value)}
                        error={!!form.errors?.[`questions.${qIndex}.text`]}
                        helperText={form.errors?.[`questions.${qIndex}.text`]}
                    />

                    <TextField
                        fullWidth
                        label="คำอธิบาย"
                        sx={{ mt: 2 }}
                        value={question.description}
                        onChange={(e) => update("description", e.target.value)}
                    />

                    <TextField
                        fullWidth
                        label="คะแนน"
                        type="number"
                        sx={{ mt: 2, mb: 2 }}
                        value={question.point}
                        onChange={(e) => update("point", e.target.value)}
                        inputProps={{
                            step: "0.1",
                            min: "0"
                        }}
                        error={!!form.errors?.[`questions.${qIndex}.point`]}
                        helperText={form.errors?.[`questions.${qIndex}.point`]}
                    />

                    {question.question_type === "choice" && (
                        <>
                            {question.choices.map((choice, ci) => (
                                <ChoiceItem
                                    sx={{ mt: 1 }}
                                    key={choice.id ?? `new-${ci}`}
                                    form={form}
                                    qIndex={qIndex}
                                    cIndex={ci}
                                    choice={choice}
                                />
                            ))}
                            {form.errors?.[`questions.${qIndex}.choices`] && (
                                <Typography sx={{ color: "red", mt: 1, fontSize: 13 }}>
                                    {form.errors[`questions.${qIndex}.choices`]}
                                </Typography>
                            )}
                            <Button sx={{ mt: 1 }} onClick={addChoice}>
                                เพิ่มตัวเลือก
                            </Button>
                        </>
                    )}

                    {question.question_type === "answer" && (
                        <Box sx={{ mt: 1 }}>
                            <TextField
                                label="คำตอบที่ถูกต้อง (เฉลย)"
                                fullWidth
                                multiline
                                minRows={2}
                                maxRows={6}
                                value={question.question_answer || ''}
                                error={!!form.errors?.[`questions.${qIndex}.question_answer`]}
                                helperText={
                                    form.errors?.[`questions.${qIndex}.question_answer`] ||
                                    "ใส่คำตอบที่ถูกต้องสำหรับใช้ในการตรวจ (ถ้ามี)"
                                }
                                onChange={(e) => update("question_answer", e.target.value)}
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        borderRadius: 2,
                                    }
                                }}
                            />
                        </Box>
                    )}
                </Paper>
            )}
        </Draggable>
    );
}
