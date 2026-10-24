import {
    Box, Paper, TextField, Typography,
    IconButton, Button, Radio, FormControlLabel, Switch, Chip
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import EditNoteIcon from '@mui/icons-material/EditNote';

export default function QuestionCard({
    q,
    qi,
    provided,
    updateQuestion,
    deleteQuestion,
    addChoice,
    form,
    updateChoice,
    deleteChoice,
    setCorrectChoice,
    updateCorrectAnswer,
}) {
    return (
        <Paper
            ref={provided.innerRef}
            {...provided.draggableProps}
            sx={{ p: 3, mt: 3, borderRadius: 3 }}
        >
            <Box
                sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                {...provided.dragHandleProps}
            >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography variant="h6">
                        คำถาม {q.order}
                    </Typography>

                    <Chip
                        size="small"
                        icon={q.type === "choice" ? <RadioButtonCheckedIcon /> : <EditNoteIcon />}
                        label={q.type === "choice" ? "เลือกตอบ" : "เขียนตอบ"}
                        color={q.type === "choice" ? "primary" : "secondary"}
                        variant="outlined"
                    />
                </Box>

                <IconButton onClick={() => deleteQuestion(qi)}>
                    <DeleteIcon />
                </IconButton>
            </Box>

            <TextField
                label="คำถาม"
                fullWidth
                required
                sx={{ mt: 2 }}
                value={q.text}
                error={!!form.errors?.[`questions.${qi}.text`]}
                helperText={form.errors?.[`questions.${qi}.text`]}
                onChange={(e) => updateQuestion(qi, "text", e.target.value)}
            />

            <TextField
                label="คำอธิบาย"
                fullWidth
                variant="standard"
                sx={{ mt: 2 }}
                value={q.description}
                error={!!form.errors?.[`questions.${qi}.description`]}
                helperText={form.errors?.[`questions.${qi}.description`]}
                onChange={(e) =>
                    updateQuestion(qi, "description", e.target.value)
                }
            />

            <TextField
                label="คะแนน"
                fullWidth
                variant="standard"
                type="number"
                sx={{ mt: 2 }}
                value={q.point}
                onChange={(e) =>
                    updateQuestion(qi, "point", e.target.value)
                }
                error={!!form.errors?.[`questions.${qi}.point`]}
                helperText={form.errors?.[`questions.${qi}.point`]}
                inputProps={{
                    step: "0.1",
                    min: "0"
                }}
            />


            {q.type === "choice" && (
                <Box sx={{ mt: 2 }}>
                    {q.choices?.map((c, ci) => (
                        <Box
                            key={ci}
                            sx={{
                                display: "flex",
                                alignItems: "center",
                                mb: 1,
                                p: 1,
                                borderRadius: 2,
                                border: c.is_correct
                                    ? "2px solid #4caf50"
                                    : "2px solid rgba(0,0,0,0.12)",
                            }}
                        >
                            <FormControlLabel
                                control={
                                    <Radio
                                        color="success"
                                        checked={c.is_correct}
                                        onChange={() => setCorrectChoice(qi, ci)}
                                    />
                                }
                                label=""
                                sx={{ mr: 1 }}
                            />

                            <TextField
                                variant="standard"
                                fullWidth
                                required
                                label="ข้อความตัวเลือก"
                                value={c.text}
                                error={!!form.errors?.[`questions.${qi}.choices.${ci}.text`]}
                                helperText={form.errors?.[`questions.${qi}.choices.${ci}.text`]}
                                onChange={(e) =>
                                    updateChoice(qi, ci, e.target.value)
                                }
                            />

                            <IconButton
                                onClick={() => deleteChoice(qi, ci)}
                                sx={{ ml: 1 }}
                            >
                                <DeleteIcon fontSize="small" />
                            </IconButton>
                        </Box>
                    ))}
                    {form.errors?.[`questions.${qi}.choices`] && (
                        <Typography sx={{ color: "red", mt: 1, fontSize: 13 }}>
                            {form.errors[`questions.${qi}.choices`]}
                        </Typography>
                    )}
                    <Button
                        startIcon={<AddIcon />}
                        sx={{ mt: 1 }}
                        onClick={() => addChoice(qi)}
                    >
                        เพิ่มตัวเลือก
                    </Button>
                </Box>
            )}


            {q.type === "answer" && (
                <Box sx={{ mt: 3 }}>
                    <TextField
                        label="คำตอบที่ถูกต้อง"
                        fullWidth
                        multiline
                        minRows={2}
                        maxRows={6}
                        value={q.question_answer || ''}
                        error={!!form.errors?.[`questions.${qi}.question_answer`]}
                        helperText={
                            form.errors?.[`questions.${qi}.question_answer`] ||
                            "ใส่คำตอบที่ถูกต้องสำหรับใช้ในการตรวจ (ถ้ามี)"
                        }
                        onChange={(e) => updateCorrectAnswer(qi, e.target.value)}
                        sx={{
                            '& .MuiOutlinedInput-root': {
                                borderRadius: 2,
                            }
                        }}
                    />
                    <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ mt: 1, display: 'block' }}
                    >
                        💡 หากนักเรียนตอบไม่ตรงตามเฉลย ระบบจะไม่ให้คะแนนอัตโนมัติครูต้องตรวจซ้ำด้วยตัวเอง
                    </Typography>
                </Box>
            )}
        </Paper>
    );
}
