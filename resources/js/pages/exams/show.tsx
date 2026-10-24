import {
    Alert,
    Backdrop,
    Box,
    Button,
    CircularProgress,
    FormControlLabel,
    Paper,
    Radio,
    RadioGroup,
    TextField,
    Typography,
    Chip,
    alpha,
    useTheme,
    useMediaQuery,
    Stack,
    LinearProgress,
    Avatar,
    Divider,
    Fade,
    Zoom,
    IconButton,
    Tooltip,
    Badge,
} from '@mui/material';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import EditNoteIcon from '@mui/icons-material/EditNote';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SendIcon from '@mui/icons-material/Send';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PersonIcon from '@mui/icons-material/Person';
import SchoolIcon from '@mui/icons-material/School';
import SecurityIcon from '@mui/icons-material/Security';
import BlockIcon from '@mui/icons-material/Block';
import RefreshIcon from '@mui/icons-material/Refresh';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import SyncIcon from '@mui/icons-material/Sync';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import CloudQueueIcon from '@mui/icons-material/CloudQueue';
import BuildIcon from '@mui/icons-material/Build';

import { useEffect, useRef, useState, useCallback } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { UAParser } from 'ua-parser-js';
import { submitExam, startExam, cheat } from '@/actions/App/Http/Controllers/ExamController';
import ExamTimer from '@/components/exams/Timer';

export default function Show({ exam, questions, questions_count }) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const { auth } = usePage().props;
    const { errors } = usePage().props;

    const [show, setShow] = useState(false);
    const [cheatPause, setCheatPause] = useState(false);
    const [isLocked, setIsLocked] = useState(false);
    const [showScrollTop, setShowScrollTop] = useState(false);
    const hasForceSubmitted = useRef(false);
    const isRefreshingRef = useRef(false);
    const [isStarting, setIsStarting] = useState(false);

    const [showResumeModal, setShowResumeModal] = useState(false);

    const endsAtRef = useRef(
        new Date(exam.end_date.replace(" ", "T")).getTime()
    );

    const totalDurationRef = useRef(
        endsAtRef.current - new Date(exam.start_date.replace(" ", "T")).getTime()
    );

    const [timeLeft, setTimeLeft] = useState<number | null>(null);

    useEffect(() => {
        if (!show) return;

        setTimeLeft(Math.max(0, endsAtRef.current - Date.now()));

        const interval = setInterval(() => {
            setTimeLeft(prev => {
                const next = Math.max(0, endsAtRef.current - Date.now());
                return next;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [show]);


    useEffect(() => {
        if (timeLeft === 0 && show && !hasForceSubmitted.current && !isLocked) {
            hasForceSubmitted.current = true;
            setIsLocked(true);

            router.post(
                `/exams/${exam.id}/force-submit`,
                { answers: answersRef.current },
                {
                    preserveScroll: true,
                    onError: () => {
                        console.error('Force submit failed');
                    },
                }
            );
        }
    }, [timeLeft, show, isLocked]);

    const danger =
        timeLeft !== null &&
        timeLeft <= totalDurationRef.current * 0.2;

    const hours = timeLeft ? Math.floor(timeLeft / (1000 * 60 * 60)) : 0;
    const minutes = timeLeft ? Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60)) : 0;
    const seconds = timeLeft ? Math.floor((timeLeft % (1000 * 60)) / 1000) : 0;


    const { data, setData, post } = useForm({
        answers: {},
    });

    const parser = new UAParser();
    const result = parser.getResult();

    const [answers, setAnswers] = useState({});
    const answersRef = useRef({});

    const pendingQueueRef = useRef<Record<string, string>>({});
    const [pendingCount, setPendingCount] = useState(0);

    const [syncStatus, setSyncStatus] = useState<"synced" | "syncing" | "pending" | "error">("synced");
    const isSyncingRef = useRef(false);
    const retryCountRef = useRef(0);
    const maxRetries = 3;

    const syncTimerRef = useRef<any>(null);

    const answeredCount = Object.keys(answers).filter(k => answers[k] && answers[k].toString().trim() !== '').length;

    const handleAnswerChange = useCallback((qid: string, value: string) => {
        if (isLocked) return;

        setAnswers(prev => {
            const updated = { ...prev, [qid]: value };
            answersRef.current = updated;
            return updated;
        });

        pendingQueueRef.current[qid] = value;
        setPendingCount(Object.keys(pendingQueueRef.current).length);
        setSyncStatus("pending");

        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = setTimeout(() => {
            triggerSync();
        }, 800);

    }, [isLocked]);

    const triggerSync = useCallback(() => {
        if (isSyncingRef.current || Object.keys(pendingQueueRef.current).length === 0) {
            return;
        }

        isSyncingRef.current = true;
        setSyncStatus("syncing");

        const toSync = { ...pendingQueueRef.current };
        pendingQueueRef.current = {};
        setPendingCount(0);

        router.post(
            `/exams/${exam.id}/autosave`,
            { answers: toSync },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => {
                    isSyncingRef.current = false;
                    retryCountRef.current = 0;

                    if (Object.keys(pendingQueueRef.current).length > 0) {
                        setSyncStatus("pending");
                        setTimeout(triggerSync, 300);
                    } else {
                        setSyncStatus("synced");
                    }
                },
                onError: () => {
                    isSyncingRef.current = false;
                    retryCountRef.current++;

                    pendingQueueRef.current = { ...toSync, ...pendingQueueRef.current };
                    setPendingCount(Object.keys(pendingQueueRef.current).length);

                    if (retryCountRef.current < maxRetries) {
                        setSyncStatus("pending");
                        setTimeout(triggerSync, 1000 * Math.pow(2, retryCountRef.current));
                    } else {
                        setSyncStatus("error");
                    }
                },
            }
        );
    }, [exam.id]);

    const handleRetrySync = useCallback(() => {
        retryCountRef.current = 0;
        setSyncStatus("pending");
        triggerSync();
    }, [triggerSync]);

    useEffect(() => {
        const restored = {};
        if (!questions || questions?.length === 0) return;

        questions.forEach(q => {
            if (q.question.question_type === 'choice' && q.answer_choice) {
                restored[q.id] = q.answer_choice;
            } else if (q.question.question_type === 'answer' && q.question_answer) {
                restored[q.id] = q.question_answer;
            }
        });
        setAnswers(restored);
        answersRef.current = restored;
    }, [questions]);

    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (isRefreshingRef.current) return;

            if (Object.keys(pendingQueueRef.current).length > 0) {
                e.preventDefault();
                e.returnValue = 'มีคำตอบที่ยังไม่ได้บันทึก คุณแน่ใจหรือไม่ว่าต้องการออก?';
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, []);

    useEffect(() => {
        const handleScroll = () => {
            setShowScrollTop(window.scrollY > 400);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };


    const handleStartExam = () => {
        if (isStarting) return;
        setIsStarting(true);

        document.documentElement.requestFullscreen?.();

        router.post(startExam(exam.id).url, {}, {
            preserveState: true,
            onSuccess: () => {
                setShow(true);
                setIsStarting(false);
            },
            onError: () => {
                setIsStarting(false);
            },
        });
    };

    useEffect(() => {
        try {
            if (sessionStorage.getItem('exam_safe_refresh') === exam.id.toString()) {
                sessionStorage.removeItem('exam_safe_refresh');
                setShowResumeModal(true);
            }
        } catch (e) {
        }
    }, []);

    const handleResumeExam = () => {
        setShowResumeModal(false);
        handleStartExam();
    };

    const handleSafeRefresh = async () => {
        isRefreshingRef.current = true;

        try {
            sessionStorage.setItem('exam_safe_refresh', exam.id.toString());
        } catch (e) {

        }

        if (document.fullscreenElement) {
            await document.exitFullscreen();
        }

        setTimeout(() => {
            window.location.reload();
        }, 100);
    };


    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = () => {
        if (isLocked || isSubmitting) return;

        setIsSubmitting(true);

        router.post(
            submitExam(exam.id).url,
            { answers: answersRef.current },
            {
                preserveScroll: true,
                onError: () => {
                    setIsSubmitting(false);
                },
                onSuccess: () => {

                },
            }
        );
    };


    const reportCheat = (type: string) => {
        router.post(cheat(exam.id).url, { type });
        setCheatPause(true);
        if (document.fullscreenElement) {
            document.exitFullscreen();
        }
    };

    useEffect(() => {
        if (auth?.student?.status === 'paused') setCheatPause(true);
    }, []);

    useEffect(() => {
        document.body.style.overflow = cheatPause ? "hidden" : "auto";
        return () => { document.body.style.overflow = "auto"; };
    }, [cheatPause]);

    useEffect(() => {
        if (!show) return;

        const onFull = () => {
            if (isRefreshingRef.current) return;
            if (!document.fullscreenElement) reportCheat("exit_fullscreen");
        };

        const onTab = () => {
            if (isRefreshingRef.current) return;
            if (document.visibilityState === "hidden") reportCheat("tab_switch");
        };

        const blockDevtools = (e: KeyboardEvent) => {
            if (e.key === "F12" || (e.ctrlKey && e.shiftKey && ["I", "J", "C"].includes(e.key))) {
                e.preventDefault();
            }
        };

        const onResize = () => { };
        onResize();

        const preventDefaultAction = (e) => e.preventDefault();
        const handleContextMenu = (e) => e.preventDefault();

        document.addEventListener("visibilitychange", onTab);
        document.addEventListener("fullscreenchange", onFull);
        document.addEventListener("keydown", blockDevtools);
        document.addEventListener("contextmenu", handleContextMenu);
        document.addEventListener("selectstart", preventDefaultAction);
        document.addEventListener("copy", preventDefaultAction);
        document.addEventListener("cut", preventDefaultAction);
        document.addEventListener("paste", preventDefaultAction);
        document.addEventListener("dragstart", preventDefaultAction);
        window.addEventListener("resize", onResize);

        return () => {
            document.removeEventListener("visibilitychange", onTab);
            document.removeEventListener("fullscreenchange", onFull);
            document.removeEventListener("keydown", blockDevtools);
            document.removeEventListener("contextmenu", handleContextMenu);
            window.removeEventListener("resize", onResize);
            document.removeEventListener("selectstart", preventDefaultAction);
            document.removeEventListener("copy", preventDefaultAction);
            document.removeEventListener("cut", preventDefaultAction);
            document.removeEventListener("paste", preventDefaultAction);
            document.removeEventListener("dragstart", preventDefaultAction);
        };
    }, [show]);

    const SyncStatusChip = () => {
        const chipBaseStyles = {
            fontWeight: 600,
            fontSize: '0.8125rem',
            height: 32,
            borderRadius: '16px',
            '& .MuiChip-label': {
                px: 1.5,
                lineHeight: 1.4,
            },
            '& .MuiChip-icon': {
                ml: 1,
            },
        };

        if (syncStatus === "synced" && pendingCount === 0) {
            return (
                <Fade in timeout={300}>
                    <Chip
                        size="small"
                        icon={<CloudDoneIcon className="text-lg" />}
                        label="บันทึกแล้ว"
                        color="success"
                        variant="outlined"
                        sx={{
                            ...chipBaseStyles,
                            borderWidth: 1.5,
                            '&:hover': {
                                backgroundColor: 'rgba(46, 125, 50, 0.08)',
                            },
                        }}
                    />
                </Fade>
            );
        }

        if (syncStatus === "syncing") {
            return (
                <Fade in timeout={300}>
                    <Chip
                        size="small"
                        icon={
                            <SyncIcon
                                className="text-lg animate-spin"
                                sx={{
                                    animation: 'spin 1s linear infinite',
                                    '@keyframes spin': {
                                        from: { transform: 'rotate(0deg)' },
                                        to: { transform: 'rotate(360deg)' },
                                    },
                                }}
                            />
                        }
                        label="กำลังบันทึก..."
                        color="info"
                        variant="outlined"
                        sx={{
                            ...chipBaseStyles,
                            borderWidth: 1.5,
                        }}
                    />
                </Fade>
            );
        }

        if (syncStatus === "pending") {
            return (
                <Fade in timeout={300}>
                    <Chip
                        size="small"
                        icon={
                            <Box
                                component="span"
                                className="flex items-center justify-center"
                                sx={{
                                    position: 'relative',
                                    width: 28,
                                    height: 28,
                                    ml: 0.5,
                                }}
                            >
                                <Badge
                                    badgeContent={pendingCount}
                                    color="warning"
                                    max={99}
                                    sx={{
                                        '& .MuiBadge-badge': {
                                            fontSize: '0.65rem',
                                            fontWeight: 700,
                                            minWidth: 18,
                                            height: 18,
                                            top: 2,
                                            right: 2,
                                            border: '2px solid #fff',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
                                        },
                                    }}
                                >
                                    <CloudQueueIcon className="text-lg text-amber-600" />
                                </Badge>
                            </Box>
                        }
                        label={
                            <span className="whitespace-nowrap">
                                รอบันทึก {pendingCount} รายการ
                            </span>
                        }
                        color="warning"
                        variant="outlined"
                        sx={{
                            ...chipBaseStyles,
                            borderWidth: 1.5,
                            pl: 1,
                            '& .MuiChip-icon': {
                                ml: 0,
                                mr: 0.5,
                            },
                            '& .MuiChip-label': {
                                pl: 1,
                                pr: 1.5,
                            },
                        }}
                    />
                </Fade>
            );
        }

        if (syncStatus === "error") {
            return (
                <Fade in timeout={300}>
                    <Chip
                        size="small"
                        icon={<CloudOffIcon className="text-lg" />}
                        label="บันทึกล้มเหลว - แตะเพื่อลองใหม่"
                        color="error"
                        variant="outlined"
                        onClick={handleRetrySync}
                        sx={{
                            ...chipBaseStyles,
                            borderWidth: 1.5,
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            '&:hover': {
                                backgroundColor: 'rgba(211, 47, 47, 0.08)',
                                transform: 'scale(1.02)',
                            },
                            '&:active': {
                                transform: 'scale(0.98)',
                            },
                        }}
                    />
                </Fade>
            );
        }

        return null;
    };

    return (
        <Box
            sx={{
                background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, 0.03)} 0%, #f8f9fa 100%)`,
                minHeight: '100vh',
                pb: 12,
                userSelect: "none",
                WebkitUserSelect: "none",
                WebkitTouchCallout: "none",
            }}
        >

            <Paper
                elevation={0}
                sx={{
                    mx: { xs: 1.5, sm: 2 },
                    mt: { xs: 1.5, sm: 2 },
                    p: { xs: 2.5, sm: 3 },
                    borderRadius: 4,
                    position: 'relative',
                    overflow: 'hidden',
                    border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
                }}
            >
                {/* Gradient top bar */}
                <Box
                    sx={{
                        height: 5,
                        width: '100%',
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
                    }}
                />

                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={2}
                >
                    <Avatar
                        sx={{
                            width: { xs: 48, sm: 56 },
                            height: { xs: 48, sm: 56 },
                            bgcolor: alpha(theme.palette.primary.main, 0.1),
                            color: 'primary.main',
                        }}
                    >
                        <SchoolIcon sx={{ fontSize: { xs: 24, sm: 28 } }} />
                    </Avatar>

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography
                            sx={{
                                fontSize: { xs: '1.25rem', sm: '1.5rem' },
                                fontWeight: 700,
                                color: 'text.primary',
                                lineHeight: 1.3,
                            }}
                        >
                            {exam.form.title}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{ mt: 0.5, color: 'text.secondary' }}
                        >
                            {exam.form.description}
                        </Typography>

                        {/* Question count & Save Status */}
                        <Stack
                            direction="row"
                            spacing={1.5}
                            alignItems="center"
                            sx={{ mt: 1.5 }}
                            flexWrap="wrap"
                        >
                            <Chip
                                size="small"
                                label={`${questions_count} ข้อ`}
                                color="primary"
                                variant="outlined"
                                sx={{ fontWeight: 600 }}
                            />

                            {/* {show && <SyncStatusChip />} */}
                        </Stack>
                    </Box>
                </Stack>
            </Paper>


            {!show && !showResumeModal && (
                <Fade in timeout={500}>
                    <Box sx={{ px: { xs: 1.5, sm: 2 }, mt: 3 }}>
                        <Paper
                            elevation={0}
                            sx={{
                                p: { xs: 3, sm: 4 },
                                borderRadius: 4,
                                maxWidth: 600,
                                mx: "auto",
                                border: `1px solid ${theme.palette.divider}`,
                            }}
                        >
                            {/* Exam Info */}
                            <Stack spacing={2} sx={{ mb: 3 }}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 2,
                                        p: 2,
                                        borderRadius: 2,
                                        bgcolor: alpha(theme.palette.primary.main, 0.04),
                                    }}
                                >
                                    <Avatar
                                        sx={{
                                            bgcolor: alpha(theme.palette.primary.main, 0.1),
                                            color: 'primary.main',
                                        }}
                                    >
                                        <PersonIcon />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="caption" color="text.secondary">
                                            ผู้คุมสอบ
                                        </Typography>
                                        <Typography fontWeight={600}>
                                            {exam.form.owner.name}
                                        </Typography>
                                    </Box>
                                </Box>

                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 2,
                                        p: 2,
                                        borderRadius: 2,
                                        bgcolor: alpha(theme.palette.success.main, 0.04),
                                    }}
                                >
                                    <Avatar
                                        sx={{
                                            bgcolor: alpha(theme.palette.success.main, 0.1),
                                            color: 'success.main',
                                        }}
                                    >
                                        <SchoolIcon />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="caption" color="text.secondary">
                                            ผู้เข้าสอบ
                                        </Typography>
                                        <Typography fontWeight={600}>
                                            {auth?.student.name}
                                        </Typography>
                                    </Box>
                                </Box>

                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 2,
                                        p: 2,
                                        borderRadius: 2,
                                        bgcolor: alpha(theme.palette.warning.main, 0.04),
                                    }}
                                >
                                    <Avatar
                                        sx={{
                                            bgcolor: alpha(theme.palette.warning.main, 0.1),
                                            color: 'warning.main',
                                        }}
                                    >
                                        <AccessTimeIcon />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="caption" color="text.secondary">
                                            ระยะเวลาสอบ
                                        </Typography>
                                        <Typography fontWeight={600} fontSize="0.9rem">
                                            {exam.start_date} - {exam.end_date}
                                        </Typography>
                                    </Box>
                                </Box>
                            </Stack>

                            <Divider sx={{ my: 3 }} />

                            {/* Rules Section */}
                            <Box sx={{ mb: 3 }}>
                                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                    <SecurityIcon color="error" />
                                    <Typography variant="h6" fontWeight={700}>
                                        กติกาการสอบ
                                    </Typography>
                                </Stack>

                                <Stack spacing={1}>
                                    {[
                                        'ห้ามสลับแท็บ / เปิดหน้าต่างใหม่',
                                        'ห้ามปิดโหมดเต็มจอ',
                                        'ห้ามแบ่งหน้าจอ',
                                        'ห้ามเปิด Developer Tools',
                                        'ห้ามคัดลอกข้อความ',
                                        'ห้ามแคปหน้าจอ',
                                    ].map((rule, index) => (
                                        <Box
                                            key={index}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1.5,
                                                p: 1.5,
                                                borderRadius: 2,
                                                bgcolor: alpha(theme.palette.error.main, 0.04),
                                                border: `1px solid ${alpha(theme.palette.error.main, 0.1)}`,
                                            }}
                                        >
                                            <BlockIcon
                                                sx={{
                                                    fontSize: 18,
                                                    color: 'error.main',
                                                }}
                                            />
                                            <Typography
                                                variant="body2"
                                                sx={{ color: 'text.secondary' }}
                                            >
                                                {rule}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Stack>
                            </Box>

                            <Alert
                                severity="warning"
                                variant="outlined"
                                icon={<WarningAmberIcon />}
                                sx={{
                                    mb: 3,
                                    borderRadius: 2,
                                    '& .MuiAlert-message': {
                                        fontWeight: 500,
                                    },
                                }}
                            >
                                โปรดอ่านกติกาให้เข้าใจก่อนเริ่มทำข้อสอบ
                            </Alert>

                            {/* Start Button */}
                            <Button
                                variant="contained"
                                size="large"
                                fullWidth
                                startIcon={auth?.student.status === 'banned' ? <BlockIcon /> : <PlayArrowIcon />}
                                disabled={auth?.student.status === 'banned' || isStarting}
                                onClick={handleStartExam}
                                sx={{
                                    py: 1.5,
                                    borderRadius: 3,
                                    fontSize: '1.1rem',
                                    fontWeight: 600,
                                    boxShadow: auth?.student.status === 'banned'
                                        ? 'none'
                                        : `0 8px 24px ${alpha(theme.palette.primary.main, 0.35)}`,
                                    '&:hover': {
                                        boxShadow: `0 12px 32px ${alpha(theme.palette.primary.main, 0.45)}`,
                                    },
                                }}
                            >
                                {auth?.student.status === 'banned'
                                    ? "คุณถูกระงับการสอบ"
                                    : isStarting
                                        ? "กำลังเริ่ม..."
                                        : "เริ่มทำข้อสอบ"}
                            </Button>
                        </Paper>
                    </Box>
                </Fade>
            )}

            {show && (
                <Box sx={{ maxWidth: 700, mx: 'auto', mt: 3, px: { xs: 1.5, sm: 2 } }}>
                    {/* Timer */}
                    <ExamTimer
                        hours={hours}
                        minutes={minutes}
                        seconds={seconds}
                        danger={danger}
                        totalQuestions={questions_count}
                        answeredQuestions={answeredCount}
                    />

                    {/* Progress Bar (Mobile) */}
                    {isMobile && (
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                mb: 2,
                                borderRadius: 3,
                                border: `1px solid ${theme.palette.divider}`,
                            }}
                        >
                            <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                                <Typography variant="body2" color="text.secondary">
                                    ความคืบหน้า
                                </Typography>
                                <Typography variant="body2" fontWeight={600}>
                                    {answeredCount}/{questions_count} ข้อ
                                </Typography>
                            </Stack>
                            <LinearProgress
                                variant="determinate"
                                value={(answeredCount / questions_count) * 100}
                                sx={{
                                    height: 8,
                                    borderRadius: 4,
                                    bgcolor: alpha(theme.palette.primary.main, 0.1),
                                }}
                            />
                        </Paper>
                    )}

                    {/* Sync Error Alert */}
                    {syncStatus === "error" && (
                        <Zoom in>
                            <Alert
                                severity="error"
                                variant="outlined"
                                icon={<CloudOffIcon />}
                                action={
                                    <Button color="inherit" size="small" onClick={handleRetrySync}>
                                        ลองอีกครั้ง
                                    </Button>
                                }
                                sx={{
                                    mb: 2,
                                    borderRadius: 3,
                                }}
                            >
                                บันทึกคำตอบล้มเหลว มี {pendingCount} ข้อที่ยังไม่ได้บันทึก
                            </Alert>
                        </Zoom>
                    )}

                    {/* Time's up Alert */}
                    {isLocked && (
                        <Zoom in>
                            <Alert
                                severity="error"
                                variant="filled"
                                icon={<AccessTimeIcon />}
                                sx={{
                                    mb: 3,
                                    borderRadius: 3,
                                    '& .MuiAlert-message': {
                                        fontWeight: 600,
                                    },
                                }}
                            >
                                หมดเวลาสอบแล้ว! ระบบกำลังส่งคำตอบอัตโนมัติ...
                            </Alert>
                        </Zoom>
                    )}

                    {/* Safe Refresh Button */}
                    <Tooltip title="รีเฟรชหน้าเว็บเพื่อแก้ปัญหา (ไม่นับเป็นการโกง)">
                        <IconButton
                            onClick={handleSafeRefresh}
                            sx={{
                                bgcolor: alpha(theme.palette.info.main, 0.08),
                                color: 'info.main',
                                mb: 2,
                                border: `1px solid ${alpha(theme.palette.info.main, 0.2)}`,
                                '&:hover': {
                                    bgcolor: alpha(theme.palette.info.main, 0.15),
                                },
                            }}
                        >
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>

                    {/* Questions */}
                    {questions.map((q, index) => (
                        <Fade in timeout={300 + index * 50} key={q.id}>
                            <Paper
                                elevation={0}
                                sx={{
                                    p: { xs: 2.5, sm: 3 },
                                    borderRadius: 3,
                                    mb: 2,
                                    opacity: isLocked ? 0.6 : 1,
                                    pointerEvents: isLocked ? 'none' : 'auto',
                                    border: `1px solid ${answers[q.id]
                                        ? alpha(theme.palette.success.main, 0.3)
                                        : theme.palette.divider
                                        }`,
                                    bgcolor: answers[q.id]
                                        ? alpha(theme.palette.success.main, 0.02)
                                        : 'background.paper',
                                    transition: 'all 0.2s ease',
                                }}
                            >
                                {/* Question Header */}
                                <Stack
                                    direction="row"
                                    alignItems="flex-start"
                                    justifyContent="space-between"
                                    spacing={1}
                                    sx={{ mb: 2 }}
                                >
                                    <Box sx={{ flex: 1 }}>
                                        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                                            <Avatar
                                                sx={{
                                                    width: 28,
                                                    height: 28,
                                                    fontSize: '0.875rem',
                                                    fontWeight: 700,
                                                    bgcolor: answers[q.id]
                                                        ? 'success.main'
                                                        : 'primary.main',
                                                }}
                                            >
                                                {index + 1}
                                            </Avatar>
                                            <Chip
                                                size="small"
                                                icon={q.question.question_type === "choice"
                                                    ? <RadioButtonCheckedIcon sx={{ fontSize: 14 }} />
                                                    : <EditNoteIcon sx={{ fontSize: 14 }} />
                                                }
                                                label={q.question.question_type === "choice" ? "เลือกตอบ" : "เขียนตอบ"}
                                                color={q.question.question_type === "choice" ? "primary" : "secondary"}
                                                variant="outlined"
                                                sx={{ fontWeight: 500, height: 24 }}
                                            />
                                            {q.question.point && (
                                                <Chip
                                                    size="small"
                                                    label={`${q.question.point} คะแนน`}
                                                    variant="outlined"
                                                    sx={{ fontWeight: 500, height: 24 }}
                                                />
                                            )}
                                        </Stack>

                                        <Typography
                                            sx={{
                                                fontSize: { xs: '1rem', sm: '1.1rem' },
                                                fontWeight: 600,
                                                lineHeight: 1.5,
                                                color: 'text.primary',
                                            }}
                                        >
                                            {q.question.question_text}
                                        </Typography>

                                        {q.question.description && (
                                            <Typography
                                                variant="body2"
                                                sx={{ mt: 1, color: 'text.secondary' }}
                                            >
                                                {q.question.description}
                                            </Typography>
                                        )}
                                    </Box>

                                    {/* Answered indicator */}
                                    {answers[q.id] && (
                                        <Tooltip title="ตอบแล้ว">
                                            <CheckCircleIcon
                                                sx={{
                                                    color: 'success.main',
                                                    fontSize: 24,
                                                }}
                                            />
                                        </Tooltip>
                                    )}
                                </Stack>

                                {/* Multiple Choice */}
                                {q.question.question_type === "choice" && (
                                    <RadioGroup
                                        value={answers[q.id] || ""}
                                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                                    >
                                        <Stack spacing={1}>
                                            {q.question.choices.map(c => (
                                                <Paper
                                                    key={c.id}
                                                    elevation={0}
                                                    sx={{
                                                        p: 0,
                                                        borderRadius: 2,
                                                        border: `1px solid ${answers[q.id] === c.id
                                                            ? theme.palette.primary.main
                                                            : theme.palette.divider
                                                            }`,
                                                        bgcolor: answers[q.id] === c.id
                                                            ? alpha(theme.palette.primary.main, 0.04)
                                                            : 'transparent',
                                                        transition: 'all 0.2s ease',
                                                        '&:hover': {
                                                            borderColor: theme.palette.primary.main,
                                                            bgcolor: alpha(theme.palette.primary.main, 0.02),
                                                        },
                                                    }}
                                                >
                                                    <FormControlLabel
                                                        value={c.id}
                                                        control={
                                                            <Radio
                                                                disabled={isLocked}
                                                                sx={{ ml: 1 }}
                                                            />
                                                        }
                                                        label={
                                                            <Typography
                                                                sx={{
                                                                    py: 1.5,
                                                                    pr: 2,
                                                                    fontWeight: answers[q.id] === c.id ? 600 : 400,
                                                                }}
                                                            >
                                                                {c.choice_text}
                                                            </Typography>
                                                        }
                                                        sx={{
                                                            m: 0,
                                                            width: '100%',
                                                        }}
                                                    />
                                                </Paper>
                                            ))}
                                        </Stack>
                                    </RadioGroup>
                                )}

                                {/* Text Answer */}
                                {q.question.question_type === "answer" && (
                                    <TextField
                                        fullWidth
                                        multiline
                                        minRows={3}
                                        maxRows={10}
                                        placeholder="พิมพ์คำตอบของคุณที่นี่..."
                                        value={answers[q.id] || ""}
                                        disabled={isLocked}
                                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                borderRadius: 2,
                                                bgcolor: alpha(theme.palette.grey[500], 0.02),
                                                '&:hover': {
                                                    bgcolor: alpha(theme.palette.grey[500], 0.04),
                                                },
                                                '&.Mui-focused': {
                                                    bgcolor: 'background.paper',
                                                },
                                            },
                                        }}
                                    />
                                )}
                            </Paper>
                        </Fade>
                    ))}

                    {/* Errors */}
                    {errors.not_complete && (
                        <Alert
                            severity="error"
                            variant="outlined"
                            sx={{ mb: 2, borderRadius: 2 }}
                        >
                            {errors.not_complete}
                        </Alert>
                    )}

                    {errors.exam && (
                        <Alert
                            severity="error"
                            variant="outlined"
                            sx={{ mb: 2, borderRadius: 2 }}
                        >
                            {errors.exam}
                        </Alert>
                    )}

                    {/* Submit Button */}
                    <Paper
                        elevation={0}
                        sx={{
                            p: 2,
                            borderRadius: 3,
                            border: `1px solid ${theme.palette.divider}`,
                            bgcolor: alpha(theme.palette.success.main, 0.02),
                        }}
                    >
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            alignItems="center"
                            justifyContent="space-between"
                            spacing={2}
                        >
                            <Box>
                                <Typography variant="body2" color="text.secondary">
                                    ตอบแล้ว {answeredCount} จาก {questions_count} ข้อ
                                </Typography>
                                {answeredCount < questions_count && (
                                    <Typography variant="caption" color="warning.main">
                                        ยังมีคำถามที่ยังไม่ได้ตอบ
                                    </Typography>
                                )}
                                {pendingCount > 0 && (
                                    <Typography variant="caption" color="info.main" sx={{ display: 'block' }}>
                                        รอบันทึก {pendingCount} ข้อ (จะบันทึกก่อนส่ง)
                                    </Typography>
                                )}
                            </Box>

                            <Button
                                variant="contained"
                                color="success"
                                size="large"
                                endIcon={isLocked || isSubmitting ? <CircularProgress size={20} color="inherit" /> : <SendIcon />}
                                onClick={handleSubmit}
                                disabled={isLocked || isSubmitting}
                                sx={{
                                    px: 4,
                                    py: 1.25,
                                    borderRadius: 2,
                                    fontWeight: 600,
                                    minWidth: { xs: '100%', sm: 180 },
                                    boxShadow: `0 4px 14px ${alpha(theme.palette.success.main, 0.35)}`,
                                }}
                            >
                                {isLocked || isSubmitting ? 'กำลังส่ง...' : 'ส่งคำตอบ'}
                            </Button>
                        </Stack>
                    </Paper>
                </Box>
            )}

            {/* Scroll to top button */}
            <Zoom in={showScrollTop && show}>
                <IconButton
                    onClick={scrollToTop}
                    sx={{
                        position: 'fixed',
                        bottom: 90,
                        right: 20,
                        bgcolor: 'background.paper',
                        boxShadow: `0 4px 14px ${alpha('#000', 0.15)}`,
                        '&:hover': {
                            bgcolor: 'background.paper',
                        },
                    }}
                >
                    <KeyboardArrowUpIcon />
                </IconButton>
            </Zoom>


            <Backdrop
                open={showResumeModal}
                sx={{
                    color: '#fff',
                    zIndex: theme => theme.zIndex.drawer + 9999,
                    backdropFilter: 'blur(16px)',
                    bgcolor: 'rgba(0,0,0,0.85)',
                    flexDirection: 'column',
                    p: 3,
                }}
            >
                <Zoom in={showResumeModal}>
                    <Box sx={{ textAlign: 'center', maxWidth: 450 }}>
                        {/* Icon */}
                        <Avatar
                            sx={{
                                width: 100,
                                height: 100,
                                bgcolor: alpha('#2196f3', 0.2),
                                mx: 'auto',
                                mb: 3,
                            }}
                        >
                            <BuildIcon sx={{ fontSize: 50, color: '#2196f3' }} />
                        </Avatar>

                        <Typography
                            variant="h4"
                            fontWeight={800}
                            sx={{
                                mb: 1,
                                background: 'linear-gradient(90deg, #2196f3, #00bcd4)',
                                backgroundClip: 'text',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            รีเฟรชสำเร็จ
                        </Typography>

                        <Typography
                            variant="h6"
                            sx={{ mb: 3, color: alpha('#fff', 0.8), fontWeight: 500 }}
                        >
                            หน้าเว็บถูกโหลดใหม่เรียบร้อยแล้ว
                        </Typography>

                        <Alert
                            severity="info"
                            variant="filled"
                            icon={<RefreshIcon />}
                            sx={{
                                mb: 3,
                                borderRadius: 3,
                                textAlign: 'left',
                            }}
                        >
                            คุณได้กดปุ่มรีเฟรชเพื่อแก้ไขปัญหา การดำเนินการนี้ไม่ถูกนับเป็นการทุจริต คำตอบที่บันทึกไว้ก่อนหน้ายังคงอยู่
                        </Alert>

                        <Paper
                            elevation={0}
                            sx={{
                                p: 2.5,
                                borderRadius: 3,
                                bgcolor: alpha('#fff', 0.05),
                                border: `1px solid ${alpha('#fff', 0.1)}`,
                                mb: 3,
                            }}
                        >
                            <Typography
                                variant="body2"
                                sx={{ color: alpha('#fff', 0.7), mb: 2.5 }}
                            >
                                กดปุ่มด้านล่างเพื่อเข้าสู่โหมดเต็มจอและทำข้อสอบต่อ
                            </Typography>

                            <Button
                                variant="contained"
                                size="large"
                                startIcon={<PlayArrowIcon />}
                                onClick={handleResumeExam}
                                sx={{
                                    borderRadius: 2,
                                    px: 5,
                                    py: 1.5,
                                    fontWeight: 700,
                                    fontSize: '1.1rem',
                                    boxShadow: `0 8px 24px ${alpha('#2196f3', 0.4)}`,
                                    '&:hover': {
                                        boxShadow: `0 12px 32px ${alpha('#2196f3', 0.5)}`,
                                    },
                                }}
                            >
                                ทำข้อสอบต่อ
                            </Button>
                        </Paper>
                    </Box>
                </Zoom>
            </Backdrop>


            <Backdrop
                open={cheatPause}
                sx={{
                    color: '#fff',
                    zIndex: theme => theme.zIndex.drawer + 9999,
                    backdropFilter: 'blur(16px)',
                    bgcolor: 'rgba(0,0,0,0.85)',
                    flexDirection: 'column',
                    p: 3,
                }}
            >
                <Zoom in={cheatPause}>
                    <Box sx={{ textAlign: 'center', maxWidth: 450 }}>

                        <Avatar
                            sx={{
                                width: 100,
                                height: 100,
                                bgcolor: alpha('#f44336', 0.2),
                                mx: 'auto',
                                mb: 3,
                                animation: 'pulse 2s ease-in-out infinite',
                                '@keyframes pulse': {
                                    '0%, 100%': {
                                        transform: 'scale(1)',
                                        boxShadow: `0 0 0 0 ${alpha('#f44336', 0.4)}`,
                                    },
                                    '50%': {
                                        transform: 'scale(1.05)',
                                        boxShadow: `0 0 0 20px ${alpha('#f44336', 0)}`,
                                    },
                                },
                            }}
                        >
                            <WarningAmberIcon sx={{ fontSize: 50, color: '#f44336' }} />
                        </Avatar>

                        <Typography
                            variant="h4"
                            fontWeight={800}
                            sx={{
                                mb: 1,
                                background: 'linear-gradient(90deg, #f44336, #ff9800)',
                                backgroundClip: 'text',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            ตรวจพบการโกง
                        </Typography>

                        <Typography
                            variant="h6"
                            sx={{ mb: 3, color: '#ffc107', fontWeight: 500 }}
                        >
                            รอครูคุมสอบตัดสินใจ...
                        </Typography>

                        <Alert
                            severity="error"
                            variant="filled"
                            sx={{
                                mb: 4,
                                borderRadius: 3,
                                textAlign: 'left',
                            }}
                        >
                            คุณได้ละเมิดกติกาการสอบ ระบบได้แจ้งครูเรียบร้อยแล้ว
                        </Alert>

                        <Paper
                            elevation={0}
                            sx={{
                                p: 2.5,
                                borderRadius: 3,
                                bgcolor: alpha('#fff', 0.05),
                                border: `1px solid ${alpha('#fff', 0.1)}`,
                                mb: 3,
                            }}
                        >
                            <Typography
                                variant="body2"
                                sx={{ color: alpha('#fff', 0.7), mb: 2 }}
                            >
                                หากครูปลดแบนแล้ว ให้กดปุ่มด้านล่างเพื่อกลับเข้าสู่การสอบ
                            </Typography>

                            <Button
                                variant="contained"
                                size="large"
                                startIcon={<RefreshIcon />}
                                onClick={async () => {
                                    if (document.fullscreenElement) {
                                        await document.exitFullscreen();
                                    }
                                    window.location.reload();
                                }}
                                sx={{
                                    borderRadius: 2,
                                    px: 4,
                                    py: 1.25,
                                    fontWeight: 600,
                                }}
                            >
                                รีเฟรชหน้าเว็บ
                            </Button>
                        </Paper>
                    </Box>
                </Zoom>
            </Backdrop>
        </Box>
    );
}