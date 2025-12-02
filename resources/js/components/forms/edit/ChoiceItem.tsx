import { Box, IconButton, TextField, FormControlLabel, Radio } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";

export default function ChoiceItem({ form, qIndex, cIndex, choice }) {
    const updateChoice = (key, value) => {
        const next = [...form.data.questions];
        next[qIndex].choices[cIndex][key] = value;
        form.setData("questions", next);
    };

    const deleteChoice = () => {
        const next = [...form.data.questions];
        next[qIndex].choices = next[qIndex].choices.filter((_, i) => i !== cIndex);
        form.setData("questions", next);
    };

    const setCorrect = () => {
        const next = [...form.data.questions];
        next[qIndex].choices = next[qIndex].choices.map((c, i) => ({
            ...c,
            is_correct: i === cIndex,
        }));
        form.setData("questions", next);
    };

    return (
        <Box
            sx={{
                display: "flex",
                alignItems: "center",
                mb: 1,
                p: 1,
                borderRadius: 2,
                border: choice.is_correct
                    ? "2px solid #4caf50"
                    : "2px solid rgba(0,0,0,0.12)",
            }}
        >
            <FormControlLabel
                control={
                    <Radio
                        color="success"
                        checked={choice.is_correct}
                        onChange={setCorrect}
                    />
                }
                label=""
                sx={{ mr: 1 }}
            />

            <TextField
                variant="standard"
                fullWidth
                label="ข้อความตัวเลือก"
                required
                value={choice.text}
                onChange={(e) => updateChoice("text", e.target.value)}
                error={!!form.errors?.[`questions.${qIndex}.choices.${cIndex}.text`]}
                helperText={form.errors?.[`questions.${qIndex}.choices.${cIndex}.text`]}
            />

            <IconButton onClick={deleteChoice} sx={{ ml: 1 }}>
                <DeleteIcon fontSize="small" />
            </IconButton>
        </Box>
    );
}
