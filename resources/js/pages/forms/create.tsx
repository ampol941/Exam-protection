import WordImportDialog from "@/components/forms/WordImportDialog";
import DescriptionIcon from "@mui/icons-material/Description";
import GoogleConfigDialog from "@/components/forms/GoogleConfigDialog";
import { useState, useCallback, useEffect } from 'react';
import {
    Box,
    Paper,
    TextField,
    Button,
    Typography,
    Tabs,
    Tab,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    CircularProgress,
    Alert,
    Snackbar,
    Avatar,
    Chip,
    Divider,
    useMediaQuery,
    useTheme,
    IconButton,
    Stack,
} from '@mui/material';
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { store } from "@/actions/App/Http/Controllers/FormController";
import LogoutIcon from '@mui/icons-material/Logout';
import GoogleIcon from '@mui/icons-material/Google';
import CloseIcon from '@mui/icons-material/Close';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

import { useQuestionForm } from "@/hooks/useQuestionForm";
import QuestionCard from "@/components/forms/create/QuestionCard";
import AuthLayout from '@/layouts/AuthLayout';

import { csrfHeaders } from '@/lib/csrf';
import ShuffleSettings from '@/components/forms/ShuffleSettings';
import TimeLimitSetting from '@/components/forms/TimeLimitSetting';
import ResultVisibilitySettings from '@/components/forms/ResultVisibilitySettings';
const sanitizeString = (str: any) => {
    if (typeof str !== 'string') return '';
    return str.trim().slice(0, 1000);
};

const isValidGoogleFormInput = (input: string) => {
    if (!input || typeof input !== 'string') return false;
    const trimmed = input.trim();
    if (trimmed.includes('docs.google.com/forms') || trimmed.includes('forms.gle/')) {
        return true;
    }
    return /^[a-zA-Z0-9_-]{20,100}$/.test(trimmed);
};

const transformGoogleFormData = (data: any, startingOrder: number) => {
    if (!data || typeof data !== 'object') {
        throw new Error('ข้อมูลไม่ถูกต้อง');
    }

    const questions = Array.isArray(data.questions) ? data.questions : [];
    const transformedQuestions: any[] = [];

    questions.forEach((q: any) => {
        if (!q) return;

        const qType =
            q.question_type === 'answer' ||
            q.type === 'SHORT_ANSWER' ||
            q.type === 'PARAGRAPH'
                ? 'answer'
                : 'choice';

        const rawPoint = Number(q.points);
        const safePoint = !isNaN(rawPoint) && rawPoint > 0 ? rawPoint : 1;

        if (qType === 'choice') {
            if (!Array.isArray(q.options) || q.options.length < 2) {
                return;
            }

            let foundCorrect = false;
            const choices = q.options
                .filter((opt: any) => opt != null && String(opt).trim() !== '')
                .slice(0, 10)
                .map((opt: any) => {
                    const optionText = sanitizeString(String(opt));
                    const matchesCorrect =
                        !foundCorrect &&
                        Array.isArray(q.correct_answers) &&
                        q.correct_answers.some(
                            (ans: any) => String(ans).trim() === optionText
                        );

                    if (matchesCorrect) {
                        foundCorrect = true;
                    }

                    return {
                        text: optionText,
                        is_correct: matchesCorrect,
                    };
                });

            if (choices.length < 2) {
                return;
            }

            transformedQuestions.push({
                order: startingOrder + transformedQuestions.length,
                text: sanitizeString(q.title || 'คำถามไม่มีชื่อ'),
                description: sanitizeString(q.description || ''),
                image_url: q.image_url || null,
                point: safePoint,
                type: 'choice',
                question_type: 'choice',
                required: q.required !== undefined ? Boolean(q.required) : true,
                choices,
                question_answer: null,
            });
        } else {
            const answerKey = sanitizeString(
                q.question_answer ||
                    (Array.isArray(q.correct_answers) && q.correct_answers.length > 0
                        ? String(q.correct_answers[0])
                        : '')
            );

            transformedQuestions.push({
                order: startingOrder + transformedQuestions.length,
                text: sanitizeString(q.title || 'คำถามไม่มีชื่อ'),
                description: sanitizeString(q.description || ''),
                image_url: q.image_url || null,
                point: safePoint,
                type: 'answer',
                question_type: 'answer',
                required: q.required !== undefined ? Boolean(q.required) : true,
                choices: [],
                question_answer: answerKey,
            });
        }
    });

    return {
        title: sanitizeString(data.title || ''),
        description: sanitizeString(data.description || ''),
        questions: transformedQuestions,
    };
};

function useGoogleSession() {
    const [session, setSession] = useState<{
        loading: boolean;
        authenticated: boolean;
        user: any;
        configured: boolean;
        redirect_uri: string;
    }>({
        loading: true,
        authenticated: false,
        user: null,
        configured: false,
        redirect_uri: "",
    });

    const checkSession = useCallback(async () => {
        setSession((prev) => ({ ...prev, loading: true }));

        try {
            const response = await fetch('/google/session', {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
            });

            if (!response.ok) {
                throw new Error('Failed to check session');
            }

            const data = await response.json();
            setSession({
                loading: false,
                authenticated: Boolean(data.authenticated),
                user: data.user,
                configured: Boolean(data.configured),
                redirect_uri: data.redirect_uri || "",
            });

            return data;
        } catch {
            setSession({
                loading: false,
                authenticated: false,
                user: null,
            });
            return { authenticated: false, user: null };
        }
    }, []);

    const logout = useCallback(async () => {
        try {
            await fetch('/google/logout', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    ...csrfHeaders(),
                },
                credentials: 'same-origin',
            });

            setSession({
                loading: false,
                authenticated: false,
                user: null,
            });

            return true;
        } catch {
            return false;
        }
    }, []);

    const redirectToLogin = useCallback(() => {
        const currentPath = window.location.pathname + window.location.search;
        window.location.href = `/google/auth?redirect_to=${encodeURIComponent(currentPath)}`;
    }, []);

    useEffect(() => {
        checkSession();
    }, [checkSession]);

    return {
        ...session,
        checkSession,
        logout,
        redirectToLogin,
    };
}

function GoogleFormImportDialog({ open, onClose, onImport, googleSession }: any) {
    const [formInput, setFormInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [loggingOut, setLoggingOut] = useState(false);

    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const { authenticated, user, logout, redirectToLogin, checkSession, configured, redirect_uri } = googleSession;
    const [configDialogOpen, setConfigDialogOpen] = useState(false);

    const handleConnectGoogle = () => {
        if (configured) {
            redirectToLogin();
        } else {
            setConfigDialogOpen(true);
        }
    };

    useEffect(() => {
        if (open) {
            checkSession();
        }
    }, [open, checkSession]);

    const handleClose = useCallback(() => {
        if (loading || loggingOut) return;
        setFormInput('');
        setError('');
        onClose();
    }, [loading, loggingOut, onClose]);

    const handleLogout = useCallback(async () => {
        setLoggingOut(true);
        await logout();
        setLoggingOut(false);
    }, [logout]);

    const handleImport = useCallback(async () => {
        setError('');

        if (!isValidGoogleFormInput(formInput)) {
            setError('กรุณาวางลิงก์ Google Form (เช่น viewform, forms.gle, edit) หรือรหัสฟอร์มที่ถูกต้อง');
            return;
        }

        setLoading(true);

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000);
            const response = await fetch(`/google/form/import?url=${encodeURIComponent(formInput.trim())}`, {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                signal: controller.signal,
            });

            clearTimeout(timeoutId);

            const contentType = response.headers.get('content-type') || '';
            if (!contentType.includes('application/json')) {
                throw new Error('เซิร์ฟเวอร์ยังไม่ได้โหลด Route ใหม่ กรุณารัน php artisan optimize:clear แล้วลองอีกครั้ง');
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'เกิดข้อผิดพลาดในการดึงข้อมูลจาก Google Form');
            }

            onImport(data);
            handleClose();
        } catch (err: any) {
            if (err.name === 'AbortError') {
                setError('หมดเวลาในการเชื่อมต่อ กรุณาลองใหม่');
            } else {
                setError(err.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่');
            }
        } finally {
            setLoading(false);
        }
    }, [formInput, onImport, handleClose]);

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth="sm"
            fullWidth
            fullScreen={isMobile}
            PaperProps={{
                sx: {
                    m: isMobile ? 0 : 2,
                    maxHeight: isMobile ? '100%' : 'calc(100% - 64px)',
                    borderRadius: isMobile ? 0 : 3,
                },
            }}
        >
            <DialogTitle
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: { xs: 2, sm: 3 },
                    py: { xs: 1.5, sm: 2 },
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <GoogleIcon sx={{ color: '#4285f4', fontSize: { xs: 24, sm: 28 } }} />
                    <Typography
                        variant="h6"
                        sx={{
                            fontSize: { xs: '1.1rem', sm: '1.25rem' },
                            fontWeight: 600,
                        }}
                    >
                        นำเข้าข้อสอบจาก Google Form
                    </Typography>
                </Box>
                <IconButton
                    onClick={handleClose}
                    disabled={loading || loggingOut}
                    size="small"
                    sx={{ ml: 1 }}
                >
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 3 } }}>
                <Box sx={{ mb: 2 }}>
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                            fontSize: { xs: '0.85rem', sm: '0.9rem' },
                            lineHeight: 1.6,
                            mb: 1.5,
                        }}
                    >
                        วางลิงก์ Google Form ได้ทุกแบบ (ลิงก์ <b>viewform</b>, ลิงก์สั้น <b>forms.gle</b>, หรือลิงก์หน้า <b>edit</b>) เพื่อดึงโจทย์ได้ทันทีโดยไม่ต้องล็อกอิน
                    </Typography>

                    <Alert
                        severity="info"
                        sx={{
                            py: 0.75,
                            px: 2,
                            borderRadius: 2,
                            '& .MuiAlert-message': {
                                fontSize: { xs: '0.8rem', sm: '0.85rem' },
                            },
                        }}
                    >
                        รองรับทั้งคำถาม <b>ปรนัย (เลือกตอบ/ดรอปดาวน์)</b> และ <b>อัตนัย (เขียนตอบสั้น/ยาว)</b> พร้อมดึงคำอธิบายและรูปภาพประกอบคำถามอัตโนมัติ
                    </Alert>
                </Box>

                <TextField
                    autoFocus={!isMobile}
                    fullWidth
                    label="ลิงก์ Google Form หรือ Form ID"
                    placeholder="เช่น https://docs.google.com/forms/d/e/.../viewform หรือ https://forms.gle/..."
                    value={formInput}
                    onChange={(e) => setFormInput(e.target.value)}
                    disabled={loading}
                    error={!!error}
                    helperText={error}
                    InputProps={{
                        sx: {
                            borderRadius: 2,
                        },
                    }}
                />

                {loading && (
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            mt: 2,
                            py: 1,
                        }}
                    >
                        <CircularProgress size={24} sx={{ color: '#673ab7' }} />
                        <Typography
                            sx={{
                                ml: 1.5,
                                fontSize: '0.95rem',
                                color: 'text.secondary',
                            }}
                        >
                            กำลังดึงข้อสอบจาก Google Form...
                        </Typography>
                    </Box>
                )}

                <Divider sx={{ my: 2.5 }} />

                {/* ส่วนเชื่อมต่อบัญชี Google (เป็นทางเลือกเสริมสำหรับฟอร์มส่วนตัวหรือดึงเฉลยจากโหมด Quiz) */}
                <Paper
                    variant="outlined"
                    sx={{
                        p: 1.5,
                        bgcolor: 'grey.50',
                        borderRadius: 2,
                    }}
                >
                    {authenticated && user ? (
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 1.5,
                                flexWrap: 'wrap',
                            }}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                                <Avatar
                                    src={user?.picture}
                                    alt={user?.name}
                                    sx={{ width: 34, height: 34 }}
                                >
                                    <GoogleIcon fontSize="small" />
                                </Avatar>
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography variant="body2" fontWeight={600} noWrap>
                                        {user?.name || 'เชื่อมต่อบัญชี Google แล้ว'}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" noWrap display="block">
                                        {user?.email} (ดึงเฉลยจากโหมด Quiz อัตโนมัติ)
                                    </Typography>
                                </Box>
                            </Box>
                            <Button
                                size="small"
                                color="inherit"
                                startIcon={<LogoutIcon fontSize="small" />}
                                onClick={handleLogout}
                                disabled={loggingOut || loading}
                            >
                                {loggingOut ? 'กำลังออก...' : 'ยกเลิกเชื่อมต่อ'}
                            </Button>
                        </Box>
                    ) : (
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            justifyContent="space-between"
                            spacing={1}
                        >
                            <Typography variant="caption" color="text.secondary">
                                ไม่จำเป็นต้องล็อกอินสำหรับฟอร์มสาธารณะ (หรือเชื่อมต่อ Google หากต้องการดึงเฉลยที่ซ่อนอยู่ในฟอร์มส่วนตัวของคุณ)
                            </Typography>
                            <Button
                                size="small"
                                variant="contained"
                                startIcon={<GoogleIcon fontSize="small" />}
                                onClick={handleConnectGoogle}
                                disabled={loading}
                                sx={{
                                    whiteSpace: 'nowrap',
                                    borderRadius: 1.5,
                                    bgcolor: '#4285f4',
                                    '&:hover': { bgcolor: '#3367d6' },
                                    fontWeight: 600,
                                }}
                            >
                                เชื่อมต่อ Google
                            </Button>
                        </Stack>
                    )}
                </Paper>
            </DialogContent>

            <DialogActions
                sx={{
                    px: { xs: 2, sm: 3 },
                    py: 2,
                    borderTop: '1px solid',
                    borderColor: 'divider',
                    gap: 1,
                }}
            >
                <Button
                    onClick={handleClose}
                    disabled={loading || loggingOut}
                    variant={isMobile ? 'outlined' : 'text'}
                    sx={{ borderRadius: 2 }}
                >
                    ยกเลิก
                </Button>
                <Button
                    onClick={handleImport}
                    variant="contained"
                    disabled={loading || loggingOut || !formInput.trim()}
                    sx={{
                        borderRadius: 2,
                        bgcolor: '#673ab7',
                        '&:hover': {
                            bgcolor: '#5e35b1',
                        },
                    }}
                >
                    {loading ? 'กำลังนำเข้า...' : 'นำเข้าข้อสอบ'}
                </Button>
            </DialogActions>
            <GoogleConfigDialog
                open={configDialogOpen}
                onClose={() => setConfigDialogOpen(false)}
                redirectUri={redirect_uri}
                onConfigSaved={() => {
                    checkSession();
                    setConfigDialogOpen(false);
                }}
            />
        </Dialog>
    );
}

export default function Create() {
    const {
        form,
        addQuestion,
        updateQuestion,
        deleteQuestion,
        addChoice,
        updateChoice,
        deleteChoice,
        setCorrectChoice,
        updateCorrectAnswer,
    } = useQuestionForm();

    const googleSession = useGoogleSession();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const [importDialogOpen, setImportDialogOpen] = useState(false);
    const [wordImportOpen, setWordImportOpen] = useState(false);
    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'warning' | 'error' | 'info';
    }>({ open: false, message: '', severity: 'success' });

    const missingCorrectCount = form.data.questions.filter((q: any) => {
        const qType = q.type ?? q.question_type ?? 'choice';
        if (qType !== 'choice') return false;
        return !Array.isArray(q.choices) || !q.choices.some((c: any) => Boolean(c.is_correct));
    }).length;

    const handleSave = () => form.post(store().url);

        const handleWordImport = useCallback(
        (data: any) => {
            try {
                const startingOrder = form.data.questions.length + 1;
                const reordered = data.questions.map((q: any, i: number) => ({
                    ...q,
                    order: startingOrder + i,
                }));

                const nextTitle = !form.data.title && data.title ? data.title : form.data.title;
                const nextDescription =
                    !form.data.description && data.description
                        ? data.description
                        : form.data.description;
                const nextQuestions = [...form.data.questions, ...reordered];

                form.setData({
                    ...form.data,
                    title: nextTitle,
                    description: nextDescription,
                    questions: nextQuestions,
                });

                const ungraded = reordered.filter(
                    (q: any) =>
                        q.type === "choice" &&
                        (!Array.isArray(q.choices) || !q.choices.some((c: any) => c.is_correct))
                ).length;

                setSnackbar({
                    open: true,
                    message:
                        ungraded > 0
                            ? `นำเข้าจาก Word สำเร็จ ${reordered.length} ข้อ (กรุณาคลิกเลือกเฉลยในข้อที่มีกรอบสีส้ม ${ungraded} ข้อ)`
                            : `นำเข้าจาก Word สำเร็จ ${reordered.length} ข้อ`,
                    severity: ungraded > 0 ? "warning" : "success",
                });
            } catch (err: any) {
                setSnackbar({
                    open: true,
                    message: err.message || "เกิดข้อผิดพลาดในการนำเข้าข้อสอบจาก Word",
                    severity: "error",
                });
            }
        },
        [form]
    );

const handleGoogleFormImport = useCallback(
        (data: any) => {
            try {
                const startingOrder = form.data.questions.length + 1;
                const transformed = transformGoogleFormData(data, startingOrder);

                if (transformed.questions.length === 0) {
                    setSnackbar({
                        open: true,
                        message: 'ไม่พบคำถามแบบเลือกตอบหรือเขียนตอบในแบบฟอร์มนี้',
                        severity: 'warning',
                    });
                    return;
                }

                const nextTitle = !form.data.title && transformed.title ? transformed.title : form.data.title;
                const nextDescription =
                    !form.data.description && transformed.description
                        ? transformed.description
                        : form.data.description;
                const nextQuestions = [...form.data.questions, ...transformed.questions];

                form.setData({
                    ...form.data,
                    title: nextTitle,
                    description: nextDescription,
                    questions: nextQuestions,
                });

                const ungradedChoices = transformed.questions.filter(
                    (q: any) =>
                        q.type === 'choice' &&
                        (!Array.isArray(q.choices) || !q.choices.some((c: any) => c.is_correct))
                ).length;

                setSnackbar({
                    open: true,
                    message:
                        ungradedChoices > 0
                            ? `นำเข้าสำเร็จ ${transformed.questions.length} ข้อ (กรุณาคลิกเลือกเฉลยในข้อที่มีกรอบสีส้ม ${ungradedChoices} ข้อ)`
                            : `นำเข้าสำเร็จ ${transformed.questions.length} คำถาม`,
                    severity: ungradedChoices > 0 ? 'warning' : 'success',
                });
            } catch (err: any) {
                setSnackbar({
                    open: true,
                    message: err.message || 'เกิดข้อผิดพลาดในการนำเข้า',
                    severity: 'error',
                });
            }
        },
        [form]
    );

    const handleCloseSnackbar = () => {
        setSnackbar((prev) => ({ ...prev, open: false }));
    };

    return (
        <AuthLayout>
            <Tabs
                sx={{ mb: 4 }}
                centered
                value={0}
                indicatorColor="secondary"
                textColor="inherit"
                variant="fullWidth"
            >
                <Tab label="สร้างแบบทดสอบ" />
            </Tabs>

            {/* Header */}
            <Paper sx={{ p: { xs: 2, sm: 4 }, borderTop: '8px solid #673ab7', borderRadius: 3 }}>
                <TextField
                    fullWidth
                    variant="standard"
                    required
                    label="ชื่อแบบทดสอบ"
                    value={form.data.title || ''}
                    error={!!form.errors.title}
                    helperText={form.errors.title}
                    onChange={(e) => form.setData('title', e.target.value)}
                    sx={{ mb: 2 }}
                />

                <TextField
                    fullWidth
                    variant="standard"
                    label="คำอธิบาย"
                    value={form.data.description || ''}
                    onChange={(e) => form.setData('description', e.target.value)}
                />

                <TimeLimitSetting
                    value={form.data.time_limit_minutes}
                    error={(form.errors as any).time_limit_minutes}
                    onChange={(value) => form.setData('time_limit_minutes', value)}
                />

                <ShuffleSettings
                    shuffleQuestions={form.data.shuffle_questions ?? true}
                    shuffleChoices={form.data.shuffle_choices ?? true}
                    onChange={(key, value) => form.setData(key, value)}
                />

                <ResultVisibilitySettings
                    showScoreImmediately={form.data.show_score_immediately ?? true}
                    allowAnswerReview={form.data.allow_answer_review ?? false}
                    allowExamReview={form.data.allow_exam_review ?? true}
                    onChange={(key, value) => form.setData(key, value)}
                />

                <Box
                    sx={{
                        mt: 3,
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        justifyContent: { xs: 'stretch', sm: 'flex-end' },
                        alignItems: { xs: 'stretch', sm: 'center' },
                        gap: 2,
                    }}
                >
                    {googleSession.authenticated && googleSession.user && !isMobile && (
                        <Chip
                            avatar={<Avatar src={googleSession.user.picture} />}
                            label={googleSession.user.email}
                            size="small"
                            variant="outlined"
                            sx={{
                                maxWidth: 250,
                                '& .MuiChip-label': {
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                },
                            }}
                        />
                    )}
                    <Button
                        variant="outlined"
                        startIcon={<DescriptionIcon sx={{ color: "#2b579a" }} />}
                        onClick={() => setWordImportOpen(true)}
                        fullWidth={isMobile}
                        sx={{
                            py: { xs: 1.25, sm: 1 },
                            borderRadius: 2,
                            borderColor: "#2b579a",
                            color: "#2b579a",
                            fontWeight: 600,
                            "&:hover": {
                                borderColor: "#1f3f70",
                                bgcolor: "rgba(43, 87, 154, 0.04)",
                            },
                        }}
                    >
                        นำเข้าจากไฟล์ Word (.docx)
                    </Button>
                    <Button
                        variant="outlined"
                        color="primary"
                        startIcon={<GoogleIcon />}
                        onClick={() => setImportDialogOpen(true)}
                        fullWidth={isMobile}
                        sx={{
                            py: { xs: 1.25, sm: 1 },
                            borderRadius: 2,
                        }}
                    >
                        นำเข้าจาก Google Form (วางลิงก์ได้ทันที)
                    </Button>
                </Box>
            </Paper>

            {missingCorrectCount > 0 && (
                <Alert
                    severity="warning"
                    icon={<WarningAmberIcon />}
                    sx={{ mt: 3, borderRadius: 2, fontWeight: 500 }}
                >
                    มีคำถามแบบเลือกตอบ <b>{missingCorrectCount} ข้อ</b> ที่ยังไม่ได้เลือกข้อที่ถูก (แสดงด้วยกรอบสีส้ม) กรุณาคลิกเลือกเฉลยให้ครบก่อนกดบันทึก
                </Alert>
            )}

            {/* DragDrop */}
            <DragDropContext
                onDragEnd={(result) => {
                    if (!result.destination) return;
                    const items = [...form.data.questions];
                    const [moved] = items.splice(result.source.index, 1);
                    items.splice(result.destination.index, 0, moved);
                    form.setData(
                        'questions',
                        items.map((q, i) => ({ ...q, order: i + 1 }))
                    );
                }}
            >
                <Droppable droppableId="droppable">
                    {(provided) => (
                        <div ref={provided.innerRef} {...provided.droppableProps}>
                            {form.data.questions.map((q, qi) => (
                                <Draggable key={qi} draggableId={String(qi)} index={qi}>
                                    {(provided) => (
                                        <QuestionCard
                                            q={q}
                                            qi={qi}
                                            form={form}
                                            provided={provided}
                                            updateQuestion={updateQuestion}
                                            deleteQuestion={deleteQuestion}
                                            addChoice={addChoice}
                                            updateChoice={updateChoice}
                                            deleteChoice={deleteChoice}
                                            setCorrectChoice={setCorrectChoice}
                                            updateCorrectAnswer={updateCorrectAnswer}
                                        />
                                    )}
                                </Draggable>
                            ))}
                            {provided.placeholder}
                        </div>
                    )}
                </Droppable>
            </DragDropContext>

            <Box sx={{ textAlign: 'center', mt: 4 }}>
                {form.errors?.questions && (
                    <Typography sx={{ color: 'red', mt: 1, fontSize: 13 }}>
                        {form.errors.questions}
                    </Typography>
                )}

                <Box
                    sx={{
                        textAlign: 'center',
                        mt: 4,
                        display: 'flex',
                        justifyContent: 'center',
                        gap: 2,
                        flexWrap: 'wrap',
                    }}
                >
                    <Button variant="contained" onClick={() => addQuestion('choice')}>
                        เพิ่มคำถามแบบเลือกตอบ
                    </Button>
                    <Button
                        variant="contained"
                        color="secondary"
                        onClick={() => addQuestion('answer')}
                    >
                        เพิ่มคำถามแบบเขียนตอบ
                    </Button>
                </Box>
            </Box>

            {/* Save */}
            <Box sx={{ textAlign: 'center', mt: 4 }}>
                <Button
                    variant="contained"
                    color="success"
                    size="large"
                    onClick={handleSave}
                    disabled={form.processing}
                >
                    บันทึกแบบทดสอบ
                </Button>
            </Box>

            {/* Google Form Import Dialog */}
            <GoogleFormImportDialog
                open={importDialogOpen}
                onClose={() => setImportDialogOpen(false)}
                onImport={handleGoogleFormImport}
                googleSession={googleSession}
            />

            <WordImportDialog
                open={wordImportOpen}
                onClose={() => setWordImportOpen(false)}
                onImport={handleWordImport}
            />

            {/* Snackbar */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert
                    onClose={handleCloseSnackbar}
                    severity={snackbar.severity}
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </AuthLayout>
    );
}
