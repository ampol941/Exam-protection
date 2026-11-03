import { useState, useRef } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Typography,
    Box,
    Paper,
    Stack,
    IconButton,
    Alert,
    CircularProgress,
    Chip,
    Divider,
    Radio,
    FormControlLabel,
    TextField,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DescriptionIcon from "@mui/icons-material/Description";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import RadioButtonCheckedIcon from "@mui/icons-material/RadioButtonChecked";
import EditNoteIcon from "@mui/icons-material/EditNote";
import DeleteIcon from "@mui/icons-material/Delete";

import { csrfHeaders } from '@/lib/csrf';
interface WordImportDialogProps {
    open: boolean;
    onClose: () => void;
    onImport: (data: {
        title: string;
        description: string;
        questions: any[];
    }) => void;
}

export default function WordImportDialog({ open, onClose, onImport }: WordImportDialogProps) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [step, setStep] = useState<"upload" | "preview">("upload");

    const [parsedData, setParsedData] = useState<{
        title: string;
        description: string;
        questions: any[];
        stats?: any;
    } | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0];
        if (!selected) return;

        if (!selected.name.toLowerCase().endsWith(".docx")) {
            setError("ระบบรองรับเฉพาะไฟล์ Word นามสกุล .docx เท่านั้น");
            setFile(null);
            return;
        }

        setError("");
        setFile(selected);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        const dropped = e.dataTransfer.files?.[0];
        if (!dropped) return;

        if (!dropped.name.toLowerCase().endsWith(".docx")) {
            setError("ระบบรองรับเฉพาะไฟล์ Word นามสกุล .docx เท่านั้น");
            return;
        }

        setError("");
        setFile(dropped);
    };

    const handleUploadAndParse = async () => {
        if (!file) return;

        setLoading(true);
        setError("");

        try {
            const formData = new FormData();
            formData.append("file", file);


            const response = await fetch("/forms/import-word", {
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
                throw new Error(data.error || data.message || "เกิดข้อผิดพลาดในการอ่านไฟล์ Word");
            }

            setParsedData(data);
            setStep("preview");
        } catch (err: any) {
            setError(err.message || "เกิดข้อผิดพลาดในการอ่านไฟล์ Word");
        } finally {
            setLoading(false);
        }
    };

    const handleToggleCorrectChoice = (qIndex: number, cIndex: number) => {
        if (!parsedData) return;
        const nextQuestions = [...parsedData.questions];
        const choices = nextQuestions[qIndex].choices.map((c: any, i: number) => ({
            ...c,
            is_correct: i === cIndex,
        }));
        nextQuestions[qIndex].choices = choices;
        setParsedData({ ...parsedData, questions: nextQuestions });
    };

    const handleQuestionTextChange = (qIndex: number, text: string) => {
        if (!parsedData) return;
        const nextQuestions = [...parsedData.questions];
        nextQuestions[qIndex].text = text;
        setParsedData({ ...parsedData, questions: nextQuestions });
    };

    const handleConfirmImport = () => {
        if (!parsedData) return;
        onImport({
            title: parsedData.title,
            description: parsedData.description,
            questions: parsedData.questions,
        });
        handleResetAndClose();
    };

    const handleResetAndClose = () => {
        setFile(null);
        setError("");
        setLoading(false);
        setParsedData(null);
        setStep("upload");
        onClose();
    };

    const missingAnswerCount =
        parsedData?.questions.filter(
            (q) => q.type === "choice" && !q.choices.some((c: any) => c.is_correct)
        ).length || 0;

    return (
        <Dialog
            open={open}
            onClose={loading ? undefined : handleResetAndClose}
            maxWidth="md"
            fullWidth
            fullScreen={step === "preview" && isMobile}
            PaperProps={{
                sx: { borderRadius: isMobile && step === "preview" ? 0 : 3, p: 1 },
            }}
        >
            <DialogTitle
                sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    pb: 1,
                    borderBottom: "1px solid #eee",
                }}
            >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <DescriptionIcon sx={{ color: "#2b579a", fontSize: 28 }} />
                    <Typography variant="h6" fontWeight={700}>
                        {step === "upload"
                            ? "นำเข้าข้อสอบจากไฟล์ Word (.docx)"
                            : "ตรวจสอบข้อสอบก่อนนำเข้า"}
                    </Typography>
                </Box>
                <IconButton onClick={handleResetAndClose} disabled={loading} size="small">
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            <DialogContent sx={{ py: 2.5 }}>
                {step === "upload" && (
                    <Box>
                        {/* Drag and Drop Box */}
                        <Box
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            sx={{
                                border: "2px dashed",
                                borderColor: file ? "#2b579a" : "rgba(0,0,0,0.2)",
                                bgcolor: file ? "rgba(43, 87, 154, 0.04)" : "#fafafa",
                                borderRadius: 3,
                                p: { xs: 3, sm: 5 },
                                textAlign: "center",
                                cursor: "pointer",
                                transition: "all 0.2s ease",
                                "&:hover": {
                                    borderColor: "#2b579a",
                                    bgcolor: "rgba(43, 87, 154, 0.04)",
                                },
                            }}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                style={{ display: "none" }}
                                onChange={handleFileChange}
                            />

                            <CloudUploadIcon sx={{ fontSize: 56, color: "#2b579a", mb: 1.5 }} />

                            <Typography variant="h6" fontWeight={600} sx={{ mb: 0.5 }}>
                                {file ? file.name : "ลากไฟล์ Word (.docx) มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์"}
                            </Typography>

                            <Typography variant="body2" color="text.secondary">
                                {file
                                    ? `ขนาด ${(file.size / 1024).toFixed(1)} KB (พร้อมแปลง)`
                                    : "รองรับไฟล์ Microsoft Word (.docx) ขนาดสูงสุด 25MB"}
                            </Typography>

                            {file && (
                                <Chip
                                    label="ไฟล์พร้อมประมวลผล"
                                    color="primary"
                                    size="small"
                                    sx={{ mt: 2, fontWeight: 600 }}
                                />
                            )}
                        </Box>

                        {error && (
                            <Alert severity="error" sx={{ mt: 2.5, borderRadius: 2 }}>
                                {error}
                            </Alert>
                        )}

                        {/* Format Guideline Tips */}
                        <Paper
                            variant="outlined"
                            sx={{
                                p: 2.5,
                                mt: 3,
                                borderRadius: 2.5,
                                bgcolor: "grey.50",
                            }}
                        >
                            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: "#2b579a" }}>
                                💡 รูปแบบข้อสอบในไฟล์ Word ที่ระบบรองรับ:
                            </Typography>

                            <Stack spacing={1} sx={{ fontSize: "0.85rem", color: "text.secondary" }}>
                                <Typography variant="caption" sx={{ fontSize: "0.85rem", lineHeight: 1.6 }}>
                                    • <b>ข้อสอบปรนัย</b>: ขึ้นต้นด้วยตัวเลข เช่น <code>1. ข้อใดถูกต้อง</code> ตามด้วยตัวเลือก <code>ก. ข. ค. ง.</code> หรือ <code>A. B. C. D.</code> (อยู่คนละบรรทัดหรือบรรทัดเดียวกันก็ได้)
                                </Typography>
                                <Typography variant="caption" sx={{ fontSize: "0.85rem", lineHeight: 1.6 }}>
                                    • <b>การระบุเฉลย</b>: ทำตัวหนาที่ตัวเลือกข้อที่ถูก, พิมพ์ <code>เฉลย: ข</code> หรือใส่ตารางเฉลยท้ายเอกสารได้
                                </Typography>
                                <Typography variant="caption" sx={{ fontSize: "0.85rem", lineHeight: 1.6 }}>
                                    • <b>ข้อสอบอัตนัย (เขียนตอบ)</b>: ข้อสอบที่ไม่มีตัวเลือก ก-ง ระบบจะแปลงเป็นข้อเขียนตอบให้อัตโนมัติ
                                </Typography>
                                <Typography variant="caption" sx={{ fontSize: "0.85rem", lineHeight: 1.6 }}>
                                    • <b>รูปภาพ</b>: สามารถแทรกรูปภาพประกอบโจทย์ในไฟล์ Word ได้ ระบบจะดึงเข้าข้อสอบให้อัตโนมัติ
                                </Typography>
                            </Stack>
                        </Paper>
                    </Box>
                )}

                {step === "preview" && parsedData && (
                    <Box>
                        {/* Summary Header */}
                        <Paper
                            variant="outlined"
                            sx={{
                                p: 2,
                                mb: 2.5,
                                borderRadius: 2.5,
                                bgcolor: "rgba(43, 87, 154, 0.04)",
                                borderColor: "rgba(43, 87, 154, 0.2)",
                            }}
                        >
                            <Typography variant="h6" fontWeight={700} color="#2b579a" sx={{ mb: 0.5 }}>
                                {parsedData.title}
                            </Typography>
                            {parsedData.description && (
                                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                                    {parsedData.description}
                                </Typography>
                            )}

                            <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                                <Chip
                                    size="small"
                                    color="primary"
                                    label={`พบข้อสอบทั้งหมด ${parsedData.questions.length} ข้อ`}
                                    sx={{ fontWeight: 600 }}
                                />
                                <Chip
                                    size="small"
                                    icon={<RadioButtonCheckedIcon fontSize="small" />}
                                    label={`ปรนัย ${parsedData.stats?.choice_count ?? 0} ข้อ`}
                                    variant="outlined"
                                />
                                {parsedData.stats?.answer_count > 0 && (
                                    <Chip
                                        size="small"
                                        icon={<EditNoteIcon fontSize="small" />}
                                        label={`อัตนัย ${parsedData.stats.answer_count} ข้อ`}
                                        variant="outlined"
                                    />
                                )}
                                {parsedData.stats?.with_image_count > 0 && (
                                    <Chip
                                        size="small"
                                        color="info"
                                        label={`📷 แนบรูปภาพจาก Word อัตโนมัติ ${parsedData.stats.with_image_count} ข้อ`}
                                        sx={{ fontWeight: 600 }}
                                    />
                                )}
                                {missingAnswerCount > 0 ? (
                                    <Chip
                                        size="small"
                                        color="warning"
                                        icon={<WarningAmberIcon fontSize="small" />}
                                        label={`ยังไม่ได้เลือกเฉลย ${missingAnswerCount} ข้อ (กรุณาคลิกเลือกด้านล่าง)`}
                                        sx={{ fontWeight: 600 }}
                                    />
                                ) : (
                                    <Chip
                                        size="small"
                                        color="success"
                                        icon={<CheckCircleIcon fontSize="small" />}
                                        label="มีเฉลยครบทุกข้อ"
                                        sx={{ fontWeight: 600 }}
                                    />
                                )}
                            </Stack>
                        </Paper>

                        {/* Questions List */}
                        <Stack spacing={2} sx={{ maxHeight: "55vh", overflowY: "auto", pr: 0.5 }}>
                            {parsedData.questions.map((q: any, qi: number) => {
                                const hasCorrect =
                                    q.type === "choice"
                                        ? q.choices.some((c: any) => c.is_correct)
                                        : true;

                                return (
                                    <Paper
                                        key={qi}
                                        variant="outlined"
                                        sx={{
                                            p: 2,
                                            borderRadius: 2,
                                            border: !hasCorrect
                                                ? "2px solid #ed6c02"
                                                : "1px solid #e0e0e0",
                                            bgcolor: !hasCorrect ? "rgba(237, 108, 2, 0.02)" : "#fff",
                                        }}
                                    >
                                        <Stack
                                            direction="row"
                                            justifyContent="space-between"
                                            alignItems="center"
                                            sx={{ mb: 1 }}
                                        >
                                            <Stack direction="row" spacing={1} alignItems="center">
                                                <Typography fontWeight={700}>
                                                    ข้อที่ {q.order}
                                                </Typography>
                                                <Chip
                                                    size="small"
                                                    label={q.type === "choice" ? "เลือกตอบ" : "เขียนตอบ"}
                                                    color={q.type === "choice" ? "primary" : "secondary"}
                                                    variant="outlined"
                                                    sx={{ height: 22, fontSize: "0.75rem" }}
                                                />
                                                <Typography variant="caption" color="text.secondary">
                                                    ({q.point} คะแนน)
                                                </Typography>
                                            </Stack>

                                            {q.type === "choice" && !hasCorrect && (
                                                <Chip
                                                    size="small"
                                                    color="warning"
                                                    label="ยังไม่มีเฉลย"
                                                    icon={<WarningAmberIcon sx={{ fontSize: 14 }} />}
                                                    sx={{ height: 22, fontSize: "0.75rem", fontWeight: 600 }}
                                                />
                                            )}
                                        </Stack>

                                        <TextField
                                            fullWidth
                                            size="small"
                                            value={q.text}
                                            onChange={(e) => handleQuestionTextChange(qi, e.target.value)}
                                            sx={{ mb: 1.5 }}
                                        />

                                        {q.image_url && (
                                            <Box sx={{ mb: 1.5, p: 1.5, bgcolor: "rgba(0,0,0,0.02)", borderRadius: 2, border: "1px solid #eee" }}>
                                                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                                                    <Chip size="small" color="info" variant="outlined" label="📷 รูปภาพประกอบที่ดึงจากไฟล์ Word อัตโนมัติ" sx={{ fontWeight: 600, fontSize: "0.75rem" }} />
                                                </Stack>
                                                <Box
                                                    component="img"
                                                    src={q.image_url}
                                                    alt={`รูปประกอบข้อที่ ${q.order}`}
                                                    sx={{
                                                        maxHeight: 240,
                                                        maxWidth: "100%",
                                                        objectFit: "contain",
                                                        borderRadius: 1.5,
                                                        display: "block",
                                                    }}
                                                />
                                            </Box>
                                        )}

                                        {q.type === "choice" && (
                                            <Stack spacing={0.75}>
                                                {q.choices.map((c: any, ci: number) => (
                                                    <Box
                                                        key={ci}
                                                        onClick={() => handleToggleCorrectChoice(qi, ci)}
                                                        sx={{
                                                            display: "flex",
                                                            alignItems: "center",
                                                            p: 0.75,
                                                            px: 1.5,
                                                            borderRadius: 1.5,
                                                            border: c.is_correct
                                                                ? "2px solid #4caf50"
                                                                : "1px solid #e0e0e0",
                                                            bgcolor: c.is_correct
                                                                ? "rgba(76, 175, 80, 0.05)"
                                                                : "transparent",
                                                            cursor: "pointer",
                                                            "&:hover": {
                                                                borderColor: c.is_correct ? "#4caf50" : "#1976d2",
                                                            },
                                                        }}
                                                    >
                                                        <FormControlLabel
                                                            control={
                                                                <Radio
                                                                    size="small"
                                                                    color="success"
                                                                    checked={Boolean(c.is_correct)}
                                                                />
                                                            }
                                                            label={
                                                                <Typography
                                                                    variant="body2"
                                                                    fontWeight={c.is_correct ? 600 : 400}
                                                                >
                                                                    {c.text}
                                                                </Typography>
                                                            }
                                                            sx={{ m: 0, width: "100%" }}
                                                        />
                                                    </Box>
                                                ))}
                                            </Stack>
                                        )}

                                        {q.type === "answer" && (
                                            <Box sx={{ mt: 1, p: 1.5, bgcolor: "grey.50", borderRadius: 1.5 }}>
                                                <Typography variant="caption" color="text.secondary" display="block">
                                                    เฉลย/แนวคำตอบ:
                                                </Typography>
                                                <Typography variant="body2" fontWeight={500}>
                                                    {q.question_answer || "(ไม่มีเฉลยข้อเขียนในเอกสาร - ครูสามารถเพิ่มเองได้)"}
                                                </Typography>
                                            </Box>
                                        )}
                                    </Paper>
                                );
                            })}
                        </Stack>
                    </Box>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2, borderTop: "1px solid #eee", gap: 1 }}>
                {step === "upload" ? (
                    <>
                        <Button onClick={handleResetAndClose} color="inherit" sx={{ borderRadius: 2 }}>
                            ยกเลิก
                        </Button>
                        <Button
                            variant="contained"
                            disabled={!file || loading}
                            onClick={handleUploadAndParse}
                            startIcon={
                                loading ? <CircularProgress size={18} color="inherit" /> : <DescriptionIcon />
                            }
                            sx={{
                                borderRadius: 2,
                                px: 3,
                                bgcolor: "#2b579a",
                                "&:hover": { bgcolor: "#1f3f70" },
                                fontWeight: 600,
                            }}
                        >
                            {loading ? "กำลังอ่านและแปลงข้อสอบ..." : "อ่านและแปลงข้อสอบ"}
                        </Button>
                    </>
                ) : (
                    <>
                        <Button
                            onClick={() => setStep("upload")}
                            variant="outlined"
                            sx={{ borderRadius: 2 }}
                        >
                            เลือกไฟล์ใหม่
                        </Button>
                        <Button
                            variant="contained"
                            color="success"
                            onClick={handleConfirmImport}
                            startIcon={<CheckCircleIcon />}
                            sx={{ borderRadius: 2, px: 3, fontWeight: 600 }}
                        >
                            ยืนยันและนำเข้าสู่แบบทดสอบ ({parsedData?.questions.length ?? 0} ข้อ)
                        </Button>
                    </>
                )}
            </DialogActions>
        </Dialog>
    );
}
