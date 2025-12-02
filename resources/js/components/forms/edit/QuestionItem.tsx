import { Paper, Box, Typography, IconButton, TextField, FormControlLabel, Switch, Button } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import { Draggable } from "@hello-pangea/dnd";
import ChoiceItem from "./ChoiceItem";
import NumberField from '@/components/NumberField';
export default function QuestionItem({ qIndex, question, form }) {
    const qPath = `questions.${qIndex}`;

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

    // add choice
    const addChoice = () => {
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
                    {/* HEADER */}
                    <Box
                        sx={{ display: "flex", justifyContent: "space-between" }}
                        {...provided.dragHandleProps}
                    >
                        <Typography variant="h6">คำถาม {question.order}</Typography>

                        <IconButton onClick={deleteQuestion}>
                            <DeleteIcon />
                        </IconButton>
                    </Box>

                    {/* TEXT */}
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
                        value={Number(question.point).toFixed(1)}
                        onChange={(e) => update("point", e.target.value)}
                        onBlur={(e) => {
                            const value = parseFloat(e.target.value);

                            if (!isNaN(value)) {
                                update("point", value.toFixed(1));  // บังคับทศนิยม 1 ตำแหน่ง
                            } else {
                                update("point", ""); // ถ้าเป็นค่าว่าง
                            }
                        }}
                        error={!!form.errors?.[`questions.${qIndex}.point`]}
                        helperText={form.errors?.[`questions.${qIndex}.point`]}
                        inputProps={{
                            step: "0.1"
                        }}
                    />



                    <>
                            {question.choices.map((choice, ci) => (
                                <ChoiceItem
                                    sx={{ mt: 1}}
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

                    {/*<FormControlLabel*/}
                    {/*    control={*/}
                    {/*        <Switch*/}
                    {/*            checked={question.required}*/}
                    {/*            onChange={(e) => update("required", e.target.checked)}*/}
                    {/*        />*/}
                    {/*    }*/}
                    {/*    label="จำเป็น"*/}
                    {/*    sx={{ mt: 2 }}*/}
                    {/*/>*/}
                </Paper>
            )}
        </Draggable>
    );
}
