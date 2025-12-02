import {
    Box, Paper, TextField, Typography,
    IconButton, Button, Radio, FormControlLabel, Switch
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";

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
                                     }) {
    return (
        <Paper
            ref={provided.innerRef}
            {...provided.draggableProps}
            sx={{ p: 3, mt: 3, borderRadius: 3 }}
        >
            <Box
                sx={{ display: "flex", justifyContent: "space-between" }}
                {...provided.dragHandleProps}
            >
                <Typography variant="h6">
                    คำถาม {q.order}
                </Typography>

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
                sx={{ mt: 2 }}
                value={Number(q.point).toFixed(1)}
                onChange={(e) =>
                    updateQuestion(qi, "point", e.target.value)
                }
            />

            {q.type === "multiple_choice" && (
                <Box sx={{ mt: 2 }}>
                    {q.choices.map((c, ci) => (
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

            {/*<FormControlLabel*/}
            {/*    sx={{ mt: 1 }}*/}
            {/*    control={*/}
            {/*        <Switch*/}
            {/*            checked={q.required}*/}
            {/*            onChange={(e) =>*/}
            {/*                updateQuestion(qi, "required", e.target.checked)*/}
            {/*            }*/}
            {/*        />*/}
            {/*    }*/}
            {/*    label="จำเป็น"*/}
            {/*/>*/}
        </Paper>
    );
}
