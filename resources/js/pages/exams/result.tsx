import { enterFullscreen } from '@/lib/fullscreen';
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Divider,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import { Link, router, usePage } from '@inertiajs/react';
import ReplayIcon from '@mui/icons-material/Replay';

import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import LockClockIcon from '@mui/icons-material/LockClock';
import MenuBookIcon from '@mui/icons-material/MenuBook';

import ExamReview, { type ExamReviewItem } from '@/components/exams/ExamReview';
import FeedbackPrompt from '@/components/FeedbackPrompt';

type ReviewChoice = { id: string; text: string; is_correct: boolean; selected: boolean };
type ReviewItem = {
    order: number;
    text: string;
    description?: string | null;
    image_url?: string | null;
    type: 'choice' | 'answer';
    point: number;
    result: 'correct' | 'wrong' | 'partial' | 'pending' | 'unanswered';
    awarded?: number;
    feedback?: string | null;
    choices?: ReviewChoice[];
    student_answer?: string | null;
    correct_answer?: string | null;
};

type Props = {
    id: string;
    formTitle?: string;
    scoreVisible: boolean;
    score: number | null;
    totalScore: number | null;
    correct: number | null;
    wrong: number | null;
    scorePending: boolean;
    reviewPending: boolean;
    review: ReviewItem[] | null;
    examReview?: ExamReviewItem[] | null;
    retake?: RetakeInfo | null;
};

type RetakeInfo = {
    pass_score: number;
    attempt: number;
    attempt_label: string;
    attempts: { label: string; score: number | null; capped: boolean }[];
    effective_score: number | null;
    passed: boolean | null;
    can_retake: boolean;
    blocker: string | null;
    retakes_left: number;
};

/**
 * เกณฑ์ผ่าน คะแนนแต่ละรอบ คะแนนที่ใช้ และปุ่มสอบแก้
 */
function RetakePanel({ examId, retake }: { examId: string; retake: RetakeInfo }) {
    const errors = (usePage().props as { errors?: Record<string, string> }).errors ?? {};
    const [loading, setLoading] = useState(false);

    return (
        <Box sx={{ mt: 3, textAlign: 'left' }}>
            {retake.passed !== null && (
                <Alert severity={retake.passed ? 'success' : 'warning'} sx={{ borderRadius: 2, mb: 1.5 }}>
                    <b>{retake.passed ? 'ผ่าน' : 'ยังไม่ผ่าน'}</b> — เกณฑ์ผ่าน {retake.pass_score} คะแนน คะแนนที่ใช้ {retake.effective_score ?? '-'} คะแนน
                </Alert>
            )}

            {retake.attempts.length > 1 && (
                <Paper variant="outlined" sx={{ borderRadius: 2, mb: 1.5 }}>
                    {retake.attempts.map((a) => (
                        <Stack key={a.label} direction="row" justifyContent="space-between" sx={{ px: 2, py: 1, borderBottom: '1px solid #E8EBF0' }}>
                            <Typography variant="body2">{a.label}</Typography>
                            <Typography variant="body2" fontWeight={600}>
                                {a.score ?? '-'} คะแนน
                                {a.capped && ` (คิดให้ ${retake.pass_score})`}
                            </Typography>
                        </Stack>
                    ))}
                    <Typography variant="caption" color="text.secondary" component="p" sx={{ px: 2, py: 1 }}>
                        คะแนนสอบแก้คิดได้ไม่เกินเกณฑ์ผ่าน และถ้าได้น้อยกว่ารอบแรกจะใช้คะแนนรอบแรก
                    </Typography>
                </Paper>
            )}

            {retake.can_retake ? (
                <>
                    <Button
                        fullWidth
                        variant="contained"
                        color="warning"
                        startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <ReplayIcon />}
                        disabled={loading}
                        onClick={() => {
                            // เข้าเต็มจอตอนกด (ต้องมาจากการกดของผู้ใช้) หน้าเริ่มสอบแก้จะเต็มจอเหมือนตอนสอบ
                            enterFullscreen();
                            router.post(
                                `/exams/${examId}/retake`,
                                {},
                                {
                                    onStart: () => setLoading(true),
                                    onFinish: () => setLoading(false),
                                    // สอบแก้ไม่ได้: อยู่หน้าผลสอบต่อ ไม่ต้องเต็มจอ
                                    onError: () => {
                                        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
                                    },
                                },
                            );
                        }}
                        sx={{ borderRadius: 2, fontWeight: 700 }}
                    >
                        สอบแก้ (เหลือ {retake.retakes_left} ครั้ง)
                    </Button>
                    <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                        สอบแก้ได้คะแนนสูงสุด {retake.pass_score} คะแนน เวลาเริ่มนับเมื่อกดเริ่มทำข้อสอบ
                    </Typography>
                </>
            ) : (
                retake.blocker && (
                    <Typography variant="body2" color="text.secondary">
                        สอบแก้: {retake.blocker}
                    </Typography>
                )
            )}
            {errors.retake && (
                <Alert severity="error" sx={{ mt: 1.5, borderRadius: 2 }}>
                    {errors.retake}
                </Alert>
            )}
        </Box>
    );
}

const THAI_CHOICE_LABELS = ['ก', 'ข', 'ค', 'ง', 'จ', 'ฉ', 'ช', 'ซ', 'ฌ', 'ญ'];

const RESULT_META: Record<ReviewItem['result'], { label: string; color: 'success' | 'error' | 'warning' | 'default'; icon: ReactElement }> = {
    correct: { label: 'ถูก', color: 'success', icon: <CheckCircleIcon /> },
    wrong: { label: 'ผิด', color: 'error', icon: <CancelIcon /> },
    partial: { label: 'ได้บางส่วน', color: 'warning', icon: <HourglassTopIcon /> },
    pending: { label: 'ไม่ตรงเฉลย (รออาจารย์ตรวจ)', color: 'warning', icon: <HourglassTopIcon /> },
    unanswered: { label: 'ไม่ได้ตอบ', color: 'default', icon: <RemoveCircleOutlineIcon /> },
};

export default function Result({
    id,
    retake,
    formTitle,
    scoreVisible,
    score,
    totalScore,
    correct,
    wrong,
    reviewPending,
    review,
    examReview,
}: Props) {
    const [examReviewOpen, setExamReviewOpen] = useState(false);
    const percentage = useMemo(() => {
        return scoreVisible && totalScore && totalScore > 0 ? Math.round(((score ?? 0) / totalScore) * 100) : 0;
    }, [score, totalScore, scoreVisible]);

    // สอบเสร็จแล้ว: ออกจากโหมดเต็มจอที่หน้าสอบเปิดไว้ (ทำที่หน้านี้ เพราะตัวตรวจจับการโกงของหน้าสอบปิดไปแล้ว ไม่ถูกนับเป็นการออกจากเต็มจอ)
    useEffect(() => {
        const doc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
        if (doc.fullscreenElement) {
            doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitFullscreenElement) {
            doc.webkitExitFullscreen?.();
        }
    }, []);

    // มีเกณฑ์ผ่าน (สอบแก้) ใช้ผลตามเกณฑ์ ไม่เช่นนั้นใช้ร้อยละ 50 เป็นสีของวงกลม
    const isPassed = retake?.passed ?? percentage >= 50;

    // ยังไม่เห็นเฉลย: เช็กใหม่ทุก 20 วินาที เพราะอาจารย์เลือกแสดงเฉลยตอนกดเผยแพร่ได้
    useEffect(() => {
        if (review) return;
        const id = setInterval(() => {
            router.reload({ preserveScroll: true } as any);
        }, 20000);
        return () => clearInterval(id);
    }, [review]);

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: review || examReviewOpen ? 'flex-start' : 'center',
                p: 2,
                py: review || examReviewOpen ? 4 : 2,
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
                <Box sx={{ height: 4, bgcolor: scoreVisible ? (isPassed ? '#2563EB' : '#94A3B8') : '#94A3B8' }} />

                <CardContent sx={{ textAlign: 'center', pt: 5, pb: 4, px: 3 }}>
                    {formTitle && (
                        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: retake && retake.attempt > 1 ? 1 : 2 }}>
                            {formTitle}
                        </Typography>
                    )}
                    {retake && retake.attempt > 1 && <Chip size="small" color="secondary" label={retake.attempt_label} sx={{ mb: 2, fontWeight: 600 }} />}

                    {scoreVisible ? (
                        <>
                            {/* Circular Score Display */}
                            <Box sx={{ position: 'relative', display: 'inline-flex', mb: 3 }}>
                                <CircularProgress variant="determinate" value={100} size={130} thickness={5} sx={{ color: '#E8EBF0' }} />
                                <CircularProgress
                                    variant="determinate"
                                    value={percentage}
                                    size={130}
                                    thickness={5}
                                    sx={{
                                        color: isPassed ? '#2563EB' : '#64748B',
                                        position: 'absolute',
                                        left: 0,
                                        '& .MuiCircularProgress-circle': { strokeLinecap: 'round' },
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
                                    <Typography variant="body2" sx={{ color: '#64748B', mt: 0.5 }}>
                                        จาก {totalScore} คะแนน
                                    </Typography>
                                </Box>
                            </Box>

                            {/* Summary Cards */}
                            <Stack direction="row" spacing={1.5}>
                                <Paper
                                    elevation={0}
                                    sx={{ flex: 1, py: 2.5, textAlign: 'center', borderRadius: 2, bgcolor: '#F0FDF4', border: '1px solid #BBF7D0' }}
                                >
                                    <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#166534' }}>{correct}</Typography>
                                    <Typography variant="body2" sx={{ color: '#3F6212', fontWeight: 500 }}>
                                        ตอบถูก
                                    </Typography>
                                </Paper>
                                <Paper
                                    elevation={0}
                                    sx={{ flex: 1, py: 2.5, textAlign: 'center', borderRadius: 2, bgcolor: '#FEF2F2', border: '1px solid #FECACA' }}
                                >
                                    <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#991B1B' }}>{wrong}</Typography>
                                    <Typography variant="body2" sx={{ color: '#991B1B', fontWeight: 500 }}>
                                        ตอบผิด
                                    </Typography>
                                </Paper>
                            </Stack>
                        </>
                    ) : (
                        <Stack alignItems="center" spacing={1.5} sx={{ py: 2 }}>
                            <CheckCircleIcon sx={{ fontSize: 64, color: 'success.main' }} />
                            <Typography variant="h6" fontWeight={700}>
                                ส่งข้อสอบเรียบร้อยแล้ว
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                คะแนนจะแสดงหลังจากอาจารย์เผยแพร่ผลสอบ
                            </Typography>
                        </Stack>
                    )}

                    {retake && <RetakePanel examId={id} retake={retake} />}

                    <FeedbackPrompt compact />

                    {reviewPending && (
                        <Alert icon={<LockClockIcon />} severity="info" variant="outlined" sx={{ mt: 3, textAlign: 'left', borderRadius: 2 }}>
                            เฉลยจะแสดงหลังจากอาจารย์เผยแพร่ผลสอบ (เมื่อทุกคนสอบเสร็จ) หน้านี้จะอัปเดตให้อัตโนมัติ
                        </Alert>
                    )}

                    {examReview && examReview.length > 0 && (
                        <Button
                            fullWidth
                            variant="outlined"
                            startIcon={<MenuBookIcon />}
                            aria-expanded={examReviewOpen}
                            onClick={() => setExamReviewOpen((open) => !open)}
                            sx={{ mt: 3, borderRadius: 2 }}
                        >
                            {examReviewOpen ? 'ซ่อนข้อสอบ' : 'ย้อนดูข้อสอบและคำตอบ'}
                        </Button>
                    )}
                    <Button component={Link} href="/student" fullWidth sx={{ mt: 2, borderRadius: 2 }}>
                        กลับหน้าหลัก
                    </Button>
                </CardContent>
            </Card>

            {examReviewOpen && examReview && (
                <ExamReview
                    items={examReview}
                    choiceLabels={THAI_CHOICE_LABELS}
                />
            )}

            {/* ===== เฉลยรายข้อ ===== */}
            {review && (
                <Box
                    onContextMenu={(e) => e.preventDefault()}
                    sx={{
                        width: '100%',
                        maxWidth: 760,
                        mt: 3,
                        position: 'relative',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                        '@media print': { display: 'none' },
                    }}
                >
                    <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
                        เฉลยและคำตอบของคุณ
                    </Typography>

                    <Stack spacing={2}>
                        {review.map((item) => {
                            const meta = RESULT_META[item.result];
                            return (
                                <Paper
                                    key={item.order}
                                    elevation={0}
                                    sx={{
                                        p: 2.5,
                                        borderRadius: 2,
                                        border: '1px solid',
                                        borderColor:
                                            item.result === 'correct' ? '#BBF7D0' : item.result === 'wrong' ? '#FECACA' : '#E8EBF0',
                                    }}
                                >
                                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mb: 1 }}>
                                        <Typography fontWeight={600}>
                                            {item.order}. {item.text}
                                        </Typography>
                                        <Stack alignItems="flex-end" spacing={0.5} sx={{ flexShrink: 0 }}>
                                            <Chip size="small" color={meta.color} icon={meta.icon} label={meta.label} />
                                            <Typography variant="caption" color="text.secondary">
                                                {Number(item.awarded ?? 0)} / {Number(item.point)} คะแนน
                                            </Typography>
                                        </Stack>
                                    </Stack>

                                    {item.description && (
                                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                            {item.description}
                                        </Typography>
                                    )}

                                    {item.image_url && (
                                        <Box
                                            component="img"
                                            src={item.image_url}
                                            alt=""
                                            draggable={false}
                                            sx={{ maxWidth: '100%', maxHeight: 280, borderRadius: 1, mb: 1, pointerEvents: 'none' }}
                                        />
                                    )}

                                    {item.type === 'choice' && item.choices && (
                                        <Stack spacing={0.75}>
                                            {item.choices.map((c, i) => (
                                                <Box
                                                    key={c.id}
                                                    sx={{
                                                        px: 1.5,
                                                        py: 1,
                                                        borderRadius: 1.5,
                                                        border: '1px solid',
                                                        borderColor: c.is_correct ? 'success.main' : c.selected ? 'error.main' : 'divider',
                                                        bgcolor: c.is_correct ? 'rgba(46,125,50,0.06)' : c.selected ? 'rgba(211,47,47,0.06)' : 'transparent',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: 1,
                                                    }}
                                                >
                                                    <Typography component="span" fontWeight={600} color="text.secondary">
                                                        {THAI_CHOICE_LABELS[i] ?? i + 1}.
                                                    </Typography>
                                                    <Typography component="span" sx={{ flex: 1 }}>
                                                        {c.text}
                                                    </Typography>
                                                    {c.selected && <Chip size="small" variant="outlined" label="คำตอบของคุณ" />}
                                                    {c.is_correct && <CheckCircleIcon fontSize="small" color="success" />}
                                                </Box>
                                            ))}
                                        </Stack>
                                    )}

                                    {item.type === 'answer' && (
                                        <Stack spacing={1}>
                                            <Box>
                                                <Typography variant="caption" color="text.secondary">
                                                    คำตอบของคุณ
                                                </Typography>
                                                <Typography sx={{ whiteSpace: 'pre-wrap' }}>{item.student_answer || '-'}</Typography>
                                            </Box>
                                            <Divider />
                                            <Box>
                                                <Typography variant="caption" color="success.main">
                                                    เฉลย
                                                </Typography>
                                                <Typography sx={{ whiteSpace: 'pre-wrap' }}>{item.correct_answer || '-'}</Typography>
                                            </Box>
                                        </Stack>
                                    )}

                                    {item.feedback && (
                                        <Alert severity="info" variant="outlined" sx={{ mt: 1.5, borderRadius: 2, whiteSpace: 'pre-wrap' }}>
                                            <b>ความเห็นจากอาจารย์:</b> {item.feedback}
                                        </Alert>
                                    )}
                                </Paper>
                            );
                        })}
                    </Stack>
                </Box>
            )}
        </Box>
    );
}
