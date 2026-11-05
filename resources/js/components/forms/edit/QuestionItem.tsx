import { useState, useRef } from "react";
import {
    Paper,
    Box,
    Typography,
    IconButton,
    TextField,
    Button,
    Chip,
    Alert,
    Stack,
    CircularProgress,
    Collapse,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import RadioButtonCheckedIcon from "@mui/icons-material/RadioButtonChecked";
import EditNoteIcon from "@mui/icons-material/EditNote";
import ImageIcon from "@mui/icons-material/Image";
import LinkIcon from "@mui/icons-material/Link";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Draggable } from "@hello-pangea/dnd";
import ChoiceItem from "./ChoiceItem";

import { csrfHeaders } from '@/lib/csrf';
export default function QuestionItem({ qIndex, question, form }: any) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [uploadError, setUploadError] = useState("");
    const [showUrlInput, setShowUrlInput] = useState(false);
    const [imageUrlDraft, setImageUrlDraft] = useState(question.image_url || "");

    const qType = question.question_type ?? question.type ?? "choice";
    const hasCorrectChoice =
        qType === "choice"
            ? Array.isArray(question.choices) &&
              question.choices.some((c: any) => Boolean(c.is_correct))
            : true;

    const update = (key: string, value: any) => {
        const next = [...form.data.questions];
        next[qIndex] = { ...next[qIndex], [key]: value };
        form.setData("questions", next);
    };

    const deleteQuestion = () => {
        const next = form.data.questions.filter((_: any, i: number) => i !== qIndex);
        const reordered = next.map((q: any, i: number) => ({ ...q, order: i + 1 }));
        form.setData("questions", reordered);
    };

    const addChoice = () => {
        if (qType !== "choice") return;
        if (question.choices.length >= 10) return;
        const next = [...form.data.questions];
        next[qIndex].choices = [
            ...next[qIndex].choices,
            {
                id: null,
                text: "",
                is_correct: false,
            },
        ];
        form.setData("questions", next);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploadError("");
        setUploadingImage(true);

        try {
            const formData = new FormData();
            formData.append("image", file);


            const response = await fetch("/forms/upload-image", {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "X-Requested-With": "XMLHttpRequest",
                    ...csrfHeaders(),
                },
                credentials: "same-origin",
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || data.error || "อัปโหลดรูปภาพไม่สำเร็จ");
            }

            update("image_url", data.url);
            setImageUrlDraft(data.url);
            setShowUrlInput(false);
        } catch (err: any) {
            setUploadError(err.message || "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ");
        } finally {
            setUploadingImage(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleApplyImageUrl = () => {
        const trimmed = imageUrlDraft.trim();
        update("image_url", trimmed || null);
        setShowUrlInput(false);
    };

    const handleRemoveImage = () => {
        update("image_url", null);
        setImageUrlDraft("");
        setUploadError("");
    };

    return (
        <Draggable draggableId={`q-${qIndex}`} index={qIndex}>
            {(provided) => (
                <Paper
                    sx={{
                        p: 3,
                        mt: 3,
                        borderRadius: 3,
                        border: !hasCorrectChoice
                            ? "2px solid #ed6c02"
                            : "1px solid rgba(0,0,0,0.08)",
                        bgcolor: !hasCorrectChoice
                            ? "rgba(237, 108, 2, 0.02)"
                            : "background.paper",
                        transition: "all 0.2s ease",
                    }}
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                >
                    <Box
                        sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 1,
                        }}
                        {...provided.dragHandleProps}
                    >
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="h6">คำถาม {question.order}</Typography>

                            <Chip
                                size="small"
                                icon={
                                    qType === "choice" ? (
                                        <RadioButtonCheckedIcon />
                                    ) : (
                                        <EditNoteIcon />
                                    )
                                }
                                label={qType === "choice" ? "เลือกตอบ" : "เขียนตอบ"}
                                color={qType === "choice" ? "primary" : "secondary"}
                                variant="outlined"
                            />

                            {qType === "choice" && !hasCorrectChoice && (
                                <Chip
                                    size="small"
                                    color="warning"
                                    icon={<WarningAmberIcon />}
                                    label="ยังไม่ได้เลือกเฉลย"
                                    sx={{ fontWeight: 600 }}
                                />
                            )}

                            {qType === "choice" && hasCorrectChoice && (
                                <Chip
                                    size="small"
                                    color="success"
                                    variant="outlined"
                                    icon={<CheckCircleIcon />}
                                    label="เลือกเฉลยแล้ว"
                                />
                            )}
                        </Box>

                        <IconButton onClick={deleteQuestion} color="error">
                            <DeleteIcon />
                        </IconButton>
                    </Box>

                    <TextField
                        fullWidth
                        required
                        label="คำถาม"
                        value={question.text || ""}
                        sx={{ mt: 2 }}
                        onChange={(e) => update("text", e.target.value)}
                        error={!!form.errors?.[`questions.${qIndex}.text`]}
                        helperText={form.errors?.[`questions.${qIndex}.text`]}
                    />

                    <TextField
                        fullWidth
                        label="คำอธิบายเพิ่มเติม (ถ้ามี)"
                        sx={{ mt: 2 }}
                        value={question.description || ""}
                        onChange={(e) => update("description", e.target.value)}
                    />

                    {/* ส่วนจัดการรูปภาพประกอบคำถาม */}
                    <Box sx={{ mt: 2 }}>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/gif,image/webp"
                            style={{ display: "none" }}
                            onChange={handleFileUpload}
                        />

                        {!question.image_url ? (
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={
                                        uploadingImage ? (
                                            <CircularProgress size={16} />
                                        ) : (
                                            <ImageIcon />
                                        )
                                    }
                                    disabled={uploadingImage}
                                    onClick={() => fileInputRef.current?.click()}
                                    sx={{ borderRadius: 2 }}
                                >
                                    {uploadingImage ? "กำลังอัปโหลด..." : "อัปโหลดรูปภาพ"}
                                </Button>

                                <Button
                                    size="small"
                                    variant="text"
                                    startIcon={<LinkIcon />}
                                    onClick={() => setShowUrlInput((prev) => !prev)}
                                    sx={{ borderRadius: 2 }}
                                >
                                    วางลิงก์รูปภาพ
                                </Button>
                            </Stack>
                        ) : (
                            <Paper
                                variant="outlined"
                                sx={{
                                    p: 1.5,
                                    mt: 1,
                                    borderRadius: 2,
                                    bgcolor: "grey.50",
                                    display: "inline-flex",
                                    flexDirection: "column",
                                    alignItems: "flex-start",
                                    maxWidth: "100%",
                                }}
                            >
                                <Box
                                    component="img"
                                    src={question.image_url}
                                    alt={`รูปประกอบคำถามที่ ${question.order}`}
                                    sx={{
                                        maxHeight: 260,
                                        maxWidth: "100%",
                                        objectFit: "contain",
                                        borderRadius: 1.5,
                                        mb: 1,
                                    }}
                                />
                                <Stack direction="row" spacing={1}>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        startIcon={<ImageIcon />}
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={uploadingImage}
                                    >
                                        เปลี่ยนรูป
                                    </Button>
                                    <Button
                                        size="small"
                                        color="error"
                                        variant="outlined"
                                        startIcon={<DeleteIcon />}
                                        onClick={handleRemoveImage}
                                    >
                                        ลบรูปภาพ
                                    </Button>
                                </Stack>
                            </Paper>
                        )}

                        <Collapse in={showUrlInput && !question.image_url}>
                            <Stack
                                direction={{ xs: "column", sm: "row" }}
                                spacing={1}
                                sx={{ mt: 1.5 }}
                            >
                                <TextField
                                    size="small"
                                    fullWidth
                                    label="URL รูปภาพ (https://...)"
                                    value={imageUrlDraft}
                                    onChange={(e) => setImageUrlDraft(e.target.value)}
                                />
                                <Button
                                    variant="contained"
                                    size="small"
                                    onClick={handleApplyImageUrl}
                                    disabled={!imageUrlDraft.trim()}
                                    sx={{ whiteSpace: "nowrap" }}
                                >
                                    ใช้รูปนี้
                                </Button>
                            </Stack>
                        </Collapse>

                        {uploadError && (
                            <Typography
                                color="error"
                                variant="caption"
                                sx={{ display: "block", mt: 0.5 }}
                            >
                                {uploadError}
                            </Typography>
                        )}
                    </Box>

                    <TextField
                        fullWidth
                        label="คะแนน"
                        type="number"
                        sx={{ mt: 2, mb: 2 }}
                        value={question.point ?? 1}
                        onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            update("point", isNaN(val) ? "" : val);
                        }}
                        onBlur={() => {
                            const val = parseFloat(question.point);
                            if (isNaN(val) || val <= 0) {
                                update("point", 1);
                            }
                        }}
                        inputProps={{
                            step: "0.1",
                            min: "0.1",
                        }}
                        error={!!form.errors?.[`questions.${qIndex}.point`]}
                        helperText={
                            form.errors?.[`questions.${qIndex}.point`] ||
                            "หากไม่ระบุหรือเป็น 0 ระบบจะตั้งเป็น 1 คะแนนอัตโนมัติ"
                        }
                    />

                    {qType === "choice" && (
                        <>
                            {!hasCorrectChoice && (
                                <Alert severity="warning" sx={{ mb: 1.5, borderRadius: 2 }}>
                                    กรุณาคลิกเลือกวงกลมหน้าตัวเลือกที่ถูกต้อง 1 ข้อ
                                </Alert>
                            )}

                            {question.choices?.map((choice: any, ci: number) => (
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
                            <Button startIcon={<AddIcon />} sx={{ mt: 1 }} onClick={addChoice}>
                                เพิ่มตัวเลือก
                            </Button>
                        </>
                    )}

                    {qType === "answer" && (
                        <Box sx={{ mt: 1 }}>
                            <TextField
                                label="คำตอบที่ถูกต้อง (เฉลย)"
                                fullWidth
                                multiline
                                minRows={2}
                                maxRows={6}
                                value={question.question_answer || ""}
                                error={!!form.errors?.[`questions.${qIndex}.question_answer`]}
                                helperText={
                                    form.errors?.[`questions.${qIndex}.question_answer`] ||
                                    "ใส่คำตอบที่ถูกต้องสำหรับใช้ในการตรวจอัตโนมัติ (หรือเว้นว่างไว้เพื่อตรวจเอง)"
                                }
                                onChange={(e) => update("question_answer", e.target.value)}
                                sx={{
                                    "& .MuiOutlinedInput-root": {
                                        borderRadius: 2,
                                    },
                                }}
                            />
                        </Box>
                    )}
                </Paper>
            )}
        </Draggable>
    );
}
