// components/sessions/SessionCard.jsx
import {
    Paper, Stack, Typography, Button, IconButton
} from "@mui/material";
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { Link, router } from '@inertiajs/react';
import { monitor } from "@/routes/exams";
import { showJoin } from "@/actions/App/Http/Controllers/ExamController";
import { getExamStatus } from "@/lib/getExamStatus";
import { openExam } from '@/actions/App/Http/Controllers/ExamController';
import { closeExam } from '@/actions/App/Http/Controllers/ExamController';
export default function SessionCard({ s, copy }) {
    const status = getExamStatus(s.start_date, s.end_date);

    function handleOpen() {
        router.post(openExam(s.id).url);
    }

    function handleClose() {
        router.post(closeExam(s.id).url);
    }

    return (
        <Paper
            elevation={0}
            sx={{
                p: 2.5,
                borderRadius: 3,
                border: "1px solid #e0e0e0",
                boxShadow: 1,
            }}
        >
            <Stack spacing={1}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {s.title}
                </Typography>

                <Stack spacing={0.3} sx={{ fontSize: "0.9rem" }}>
                    <Typography color="text.secondary">เริ่ม: {s.start_date}</Typography>
                    <Typography color="text.secondary">สิ้นสุด: {s.end_date}</Typography>
                    <Typography color="text.secondary">
                        ผู้เข้าสอบ: {s.participants_count} คน
                    </Typography>

                    <Typography
                        sx={{
                            fontWeight: 600,
                            mt: 0.5,
                            color:
                                status === "open"
                                    ? "#4caf50"
                                    : status === "waiting"
                                        ? "#ff9800"
                                        : "#f44336",
                        }}
                    >
                        สถานะ:
                        {status === "open"
                            ? " กำลังเปิดสอบ"
                            : status === "waiting"
                                ? " รอเปิดสอบ"
                                : " หมดเวลาสอบ"}
                    </Typography>
                </Stack>

                {/* ปุ่ม */}
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2 }}>
                    <Link href={monitor(s.id)} style={{ width: "100%" }}>
                        <Button fullWidth size="small" color="warning" variant="outlined" sx={{ borderRadius: 2 }}>
                            ควบคุมการสอบ
                        </Button>
                    </Link>

                    {status === "waiting" && (
                        <Button fullWidth size="small" color="success" variant="outlined" sx={{ borderRadius: 2 }} onClick={handleOpen}>
                            เปิดสอบทันที
                        </Button>
                    )}

                    {status === "open" && (
                        <Button fullWidth size="small" color="error" variant="outlined" sx={{ borderRadius: 2 }} onClick={handleClose}>
                            ปิดสอบทันที
                        </Button>
                    )}



                    <IconButton
                        onClick={() => copy(window.location.origin + showJoin(s.id).url)}
                        sx={{ alignSelf: "center" }}
                    >
                        <ContentCopyIcon fontSize="small" />
                    </IconButton>
                </Stack>
            </Stack>
        </Paper>
    );
}
