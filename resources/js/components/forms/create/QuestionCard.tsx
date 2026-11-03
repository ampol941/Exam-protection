import { useState, useRef } from "react";
import {
    Box,
    Paper,
    TextField,
    Typography,
    IconButton,
    Button,
    Radio,
    FormControlLabel,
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

import { csrfHeaders } from '@/lib/csrf';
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
}: any) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [uploadError, setUploadError] = useState("");
    const [showUrlInput, setShowUrlInput] = useState(false);
    const [imageUrlDraft, setImageUrlDraft] = useState(q.image_url || "");

    const qType = q.type ?? q.question_type ?? "choice";
    const hasCorrectChoice =
        qType === "choice"
            ? Array.isArray(q.choices) && q.choices.some((c: any) => Boolean(c.is_correct))
            : true;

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

            updateQuestion(qi, "image_url", data.url);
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
        updateQuestion(qi, "image_url", trimmed || null);
        setShowUrlInput(false);
    };

    const handleRemoveImage = () => {
        updateQuestion(qi, "image_url", null);
        setImageUrlDraft("");
        setUploadError("");
    };

    return (
        <Paper
            ref={provided.innerRef}
            {...provided.draggableProps}
            sx={{
                p: 3,
                mt: 3,
                borderRadius: 3,
                border: !hasCorrectChoice
                    ? "2px solid #ed6c02"
                    : "1px solid rgba(0,0,0,0.08)",
                bgcolor: !hasCorrectChoice ? "rgba(237, 108, 2, 0.02)" : "background.paper",
                transition: "all 0.2s ease",
            }}
        >
            <Box
                sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}
                {...provided.dragHandleProps}
            >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                    <Typography variant="h6">คำถาม {q.order}</Typography>

                    <Chip
                        size="small"
                        icon={qType === "choice" ? <RadioButtonCheckedIcon /> : <EditNoteIcon />}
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

                <IconButton onClick={() => deleteQuestion(qi)} color="error">
                    <DeleteIcon />
                </IconButton>
            </Box>

            <TextField
                label="คำถาม"
                fullWidth
                required
                sx={{ mt: 2 }}
                value={q.text || ""}
                error={!!form.errors?.[`questions.${qi}.text`]}
                helperText={form.errors?.[`questions.${qi}.text`]}
                onChange={(e) => updateQuestion(qi, "text", e.target.value)}
            />

            <TextField
                label="คำอธิบายเพิ่มเติม (ถ้ามี)"
                fullWidth
                variant="standard"
                sx={{ mt: 2 }}
                value={q.description || ""}
                error={!!form.errors?.[`questions.${qi}.description`]}
                helperText={form.errors?.[`questions.${qi}.description`]}
                onChange={(e) => updateQuestion(qi, "description", e.target.value)}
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

                {!q.image_url ? (
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={
                                uploadingImage ? <CircularProgress size={16} /> : <ImageIcon />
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
                            src={q.image_url}
                            alt={`รูปประกอบคำถามที่ ${q.order}`}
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

                <Collapse in={showUrlInput && !q.image_url}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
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
                    <Typography color="error" variant="caption" sx={{ display: "block", mt: 0.5 }}>
                        {uploadError}
                    </Typography>
                )}
            </Box>

            <TextField
                label="คะแนน"
                fullWidth
                variant="standard"
                type="number"
                sx={{ mt: 2 }}
                value={q.point ?? 1}
                onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    updateQuestion(qi, "point", isNaN(val) ? "" : val);
                }}
                onBlur={() => {
                    const val = parseFloat(q.point);
                    if (isNaN(val) || val <= 0) {
                        updateQuestion(qi, "point", 1);
                    }
                }}
                error={!!form.errors?.[`questions.${qi}.point`]}
                helperText={form.errors?.[`questions.${qi}.point`] || "หากไม่ระบุหรือเป็น 0 ระบบจะตั้งเป็น 1 คะแนนอัตโนมัติ"}
                inputProps={{
                    step: "0.1",
                    min: "0.1",
                }}
            />

            {qType === "choice" && (
                <Box sx={{ mt: 2 }}>
                    {!hasCorrectChoice && (
                        <Alert severity="warning" sx={{ mb: 1.5, borderRadius: 2 }}>
                            กรุณาคลิกเลือกวงกลมหน้าตัวเลือกที่ถูกต้อง 1 ข้อ
                        </Alert>
                    )}

                    {q.choices?.map((c: any, ci: number) => (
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
                                    : !hasCorrectChoice
                                      ? "1px dashed #ed6c02"
                                      : "2px solid rgba(0,0,0,0.12)",
                                bgcolor: c.is_correct ? "rgba(76, 175, 80, 0.04)" : "transparent",
                            }}
                        >
                            <FormControlLabel
                                control={
                                    <Radio
                                        color="success"
                                        checked={Boolean(c.is_correct)}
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
                                label={`ตัวเลือกที่ ${ci + 1}`}
                                value={c.text || ""}
                                error={!!form.errors?.[`questions.${qi}.choices.${ci}.text`]}
                                helperText={form.errors?.[`questions.${qi}.choices.${ci}.text`]}
                                onChange={(e) => updateChoice(qi, ci, e.target.value)}
                            />

                            <IconButton onClick={() => deleteChoice(qi, ci)} sx={{ ml: 1 }}>
                                <DeleteIcon fontSize="small" />
                            </IconButton>
                        </Box>
                    ))}
                    {form.errors?.[`questions.${qi}.choices`] && (
                        <Typography sx={{ color: "red", mt: 1, fontSize: 13 }}>
                            {form.errors[`questions.${qi}.choices`]}
                        </Typography>
                    )}
                    <Button startIcon={<AddIcon />} sx={{ mt: 1 }} onClick={() => addChoice(qi)}>
                        เพิ่มตัวเลือก
                    </Button>
                </Box>
            )}

            {qType === "answer" && (
                <Box sx={{ mt: 3 }}>
                    <TextField
                        label="คำตอบที่ถูกต้อง (เฉลย)"
                        fullWidth
                        multiline
                        minRows={2}
                        maxRows={6}
                        value={q.question_answer || ""}
                        error={!!form.errors?.[`questions.${qi}.question_answer`]}
                        helperText={
                            form.errors?.[`questions.${qi}.question_answer`] ||
                            "ใส่คำตอบที่ถูกต้องสำหรับใช้ในการตรวจอัตโนมัติ (หรือเว้นว่างไว้เพื่อตรวจเอง)"
                        }
                        onChange={(e) => updateCorrectAnswer(qi, e.target.value)}
                        sx={{
                            "& .MuiOutlinedInput-root": {
                                borderRadius: 2,
                            },
                        }}
                    />
                    <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ mt: 1, display: "block" }}
                    >
                        💡 หากนักเรียนตอบไม่ตรงตามเฉลย ระบบจะแยกไว้ในหมวดรอครูตรวจให้โดยอัตโนมัติ
                    </Typography>
                </Box>
            )}
        </Paper>
    );
}
