import { useMemo } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Button,
    Stack,
    Paper,
    CircularProgress,
    Link,
} from '@mui/material';

import ArrowBackIcon from '@mui/icons-material/ArrowBack';

import { show } from '@/routes/exams';

export default function Result({ id, score, totalScore, correct, wrong }) {
    const percentage = useMemo(() => {
        return totalScore > 0 ? Math.round((score / totalScore) * 100) : 0;
    }, [score, totalScore]);

    const isPassed = percentage >= 50;

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                p: 2,
                bgcolor: '#F8F9FB',
            }}
        >
            <Card
                sx={{
                    width: '100%',
                    maxWidth: 380,
                    borderRadius: 3,
                    boxShadow: '0 2px 20px rgba(0,0,0,0.06)',
                    border: '1px solid #E8EBF0',
                    overflow: 'hidden',
                }}
            >
                {/* Top Accent Bar */}
                <Box
                    sx={{
                        height: 4,
                        bgcolor: isPassed ? '#2563EB' : '#94A3B8',
                    }}
                />

                <CardContent sx={{ textAlign: 'center', pt: 5, pb: 4, px: 3 }}>
                    {/* Circular Score Display */}
                    <Box sx={{ position: 'relative', display: 'inline-flex', mb: 3 }}>
                        <CircularProgress
                            variant="determinate"
                            value={100}
                            size={130}
                            thickness={5}
                            sx={{ color: '#E8EBF0' }}
                        />
                        <CircularProgress
                            variant="determinate"
                            value={percentage}
                            size={130}
                            thickness={5}
                            sx={{
                                color: isPassed ? '#2563EB' : '#64748B',
                                position: 'absolute',
                                left: 0,
                                '& .MuiCircularProgress-circle': {
                                    strokeLinecap: 'round',
                                },
                            }}
                        />
                        <Box
                            sx={{
                                position: 'absolute',
                                inset: 0,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: '2.25rem',
                                    fontWeight: 700,
                                    lineHeight: 1,
                                    color: isPassed ? '#1E40AF' : '#475569',
                                    letterSpacing: '-0.02em',
                                }}
                            >
                                {score}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{ color: '#64748B', mt: 0.5 }}
                            >
                                จาก {totalScore} คะแนน
                            </Typography>
                        </Box>
                    </Box>



                    {/* Summary Cards */}
                    <Stack direction="row" spacing={1.5} sx={{ mb: 3 }}>
                        <Paper
                            elevation={0}
                            sx={{
                                flex: 1,
                                py: 2.5,
                                textAlign: 'center',
                                borderRadius: 2,
                                bgcolor: '#F0FDF4',
                                border: '1px solid #BBF7D0',
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: '1.5rem',
                                    fontWeight: 700,
                                    color: '#166534',
                                }}
                            >
                                {correct}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{ color: '#3F6212', fontWeight: 500 }}
                            >
                                ตอบถูก
                            </Typography>
                        </Paper>

                        <Paper
                            elevation={0}
                            sx={{
                                flex: 1,
                                py: 2.5,
                                textAlign: 'center',
                                borderRadius: 2,
                                bgcolor: '#FEF2F2',
                                border: '1px solid #FECACA',
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: '1.5rem',
                                    fontWeight: 700,
                                    color: '#991B1B',
                                }}
                            >
                                {wrong}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{ color: '#991B1B', fontWeight: 500 }}
                            >
                                ตอบผิด
                            </Typography>
                        </Paper>
                    </Stack>



                    {/* Back Button */}
                    <Link href={show(id).url} underline="none">
                        <Button
                            fullWidth
                            variant="contained"
                            size="large"
                            startIcon={<ArrowBackIcon />}
                            sx={{
                                borderRadius: 2,
                                py: 1.5,
                                fontWeight: 600,
                                textTransform: 'none',
                                bgcolor: '#1E40AF',
                                boxShadow: 'none',
                                '&:hover': {
                                    bgcolor: '#1E3A8A',
                                    boxShadow: 'none',
                                },
                            }}
                        >
                            กลับไปหน้าข้อสอบ
                        </Button>
                    </Link>
                </CardContent>
            </Card>
        </Box>
    );
}