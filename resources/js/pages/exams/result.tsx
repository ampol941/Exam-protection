import {
    Box,
    Card,
    CardContent,
    Typography,
    Button,
    Stack,
    Divider,
    Link,
    Paper,
} from '@mui/material';

import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

import { show } from '@/routes/exams';

export default function Result({ id, score, totalScore, correct, wrong }) {
    return (
        <Box
            sx={{
                minHeight: "100vh",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                background: "linear-gradient(135deg, #e9eef6, #f7f9fc)",
                p: 3,
            }}
        >
            <Card
                sx={{
                    width: "100%",
                    maxWidth: 500,
                    borderRadius: 4,
                    boxShadow: "0 10px 30px rgba(0,0,0,0.08)",
                    overflow: "hidden",
                }}
            >
                {/* Top Highlight Bar */}
                <Box
                    sx={{
                        height: 10,
                        background: "linear-gradient(90deg, #1976d2, #42a5f5)",
                    }}
                />

                <CardContent sx={{ textAlign: "center", p: 4 }}>
                    {/* Icon */}
                    <EmojiEventsIcon sx={{ fontSize: 60, color: "#1976d2", mb: 1 }} />

                    {/* คะแนนใหญ่ */}
                    <Typography
                        variant="h3"
                        sx={{ fontWeight: 900, color: "#1976d2", mb: 1 }}
                    >
                        {score} / {totalScore}
                    </Typography>

                    <Typography variant="body1" sx={{ color: "text.secondary", mb: 4 }}>
                        คะแนนรวมของคุณ
                    </Typography>

                    <Divider sx={{ my: 4 }} />

                    {/* Summary Cards */}
                    <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={2}
                        justifyContent="center"
                        sx={{ mb: 3 }}
                    >
                        {/* Correct */}
                        <Paper
                            elevation={0}
                            sx={{
                                p: 3,
                                textAlign: "center",
                                borderRadius: 3,
                                minWidth: 140,
                                background: "rgba(25,118,210,0.08)",
                                border: "1px solid rgba(25,118,210,0.15)",
                            }}
                        >
                            <CheckCircleIcon sx={{ fontSize: 36, color: "#1976d2", mb: 1 }} />
                            <Typography variant="h5" sx={{ fontWeight: 700, color: "#1976d2" }}>
                                {correct}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                ข้อตอบถูก
                            </Typography>
                        </Paper>

                        {/* Wrong */}
                        <Paper
                            elevation={0}
                            sx={{
                                p: 3,
                                textAlign: "center",
                                borderRadius: 3,
                                minWidth: 140,
                                background: "rgba(211,47,47,0.08)",
                                border: "1px solid rgba(211,47,47,0.15)",
                            }}
                        >
                            <CancelIcon sx={{ fontSize: 36, color: "#d32f2f", mb: 1 }} />
                            <Typography variant="h5" sx={{ fontWeight: 700, color: "#d32f2f" }}>
                                {wrong}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                ข้อตอบผิด
                            </Typography>
                        </Paper>
                    </Stack>

                    <Divider sx={{ my: 4 }} />

                    {/* Button */}
                    <Stack spacing={2} sx={{ mt: 3 }}>
                        <Link href={show(id).url} underline="none">
                            <Button
                                fullWidth
                                variant="contained"
                                size="large"
                                startIcon={<ArrowBackIcon />}
                                sx={{
                                    borderRadius: 3,
                                    py: 1.4,
                                    fontSize: "1.05rem",
                                    fontWeight: 600,
                                    textTransform: "none",
                                }}
                            >
                                กลับไปหน้าข้อสอบ
                            </Button>
                        </Link>
                    </Stack>
                </CardContent>
            </Card>
        </Box>
    );
}
