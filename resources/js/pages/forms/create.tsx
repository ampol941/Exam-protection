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
} from '@mui/material';
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { store } from "@/actions/App/Http/Controllers/FormController";
import LogoutIcon from '@mui/icons-material/Logout';
import GoogleIcon from '@mui/icons-material/Google';
import CloseIcon from '@mui/icons-material/Close';

import { useQuestionForm } from "@/hooks/useQuestionForm";
import QuestionCard from "@/components/forms/create/QuestionCard";
import AuthLayout from '@/layouts/AuthLayout';


const sanitizeString = (str) => {
    if (typeof str !== 'string') return '';
    return str.trim().slice(0, 1000);
};

const isValidFormId = (formId) => {
    if (typeof formId !== 'string') return false;
    return /^[a-zA-Z0-9_-]{20,60}$/.test(formId.trim());
};

const extractFormId = (input) => {
    if (!input || typeof input !== 'string') return null;

    const trimmed = input.trim();

    if (trimmed.includes('docs.google.com/forms')) {
        const match = trimmed.match(/\/forms\/d\/([a-zA-Z0-9_-]+)/);
        if (match) return match[1];
    }

    if (isValidFormId(trimmed)) {
        return trimmed;
    }

    return null;
};

const transformGoogleFormData = (data, startingOrder) => {
    if (!data || typeof data !== 'object') {
        throw new Error('ข้อมูลไม่ถูกต้อง');
    }

    const questions = Array.isArray(data.questions) ? data.questions : [];

    const transformedQuestions = questions
        .filter((q) => {
            return q?.type === 'RADIO' && Array.isArray(q.options) && q.options.length > 0;
        })
        .map((q, index) => {
            const choices = q.options.filter((opt) => opt != null).map((opt) => {
                const optionText = sanitizeString(String(opt));
                const isCorrect = Array.isArray(q.correct_answers) &&
                    q.correct_answers.some((ans) => String(ans) === String(opt));

                return {
                    text: optionText,
                    is_correct: isCorrect,
                };
            });

            return {
                order: startingOrder + index,
                text: sanitizeString(q.title || ''),
                description: '',
                point: q.points ?? 1,
                type: 'choice',
                required: true,
                choices,
            };
        });

    return {
        title: sanitizeString(data.title || ''),
        description: sanitizeString(data.description || ''),
        questions: transformedQuestions,
    };
};


function useGoogleSession() {
    const [session, setSession] = useState({
        loading: true,
        authenticated: false,
        user: null,
    });

    const checkSession = useCallback(async () => {
        setSession(prev => ({ ...prev, loading: true }));

        try {
            const response = await fetch('/google/session', {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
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
                authenticated: data.authenticated,
                user: data.user,
            });

            return data;
        } catch (err) {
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
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '',
                },
                credentials: 'same-origin',
            });

            setSession({
                loading: false,
                authenticated: false,
                user: null,
            });

            return true;
        } catch (err) {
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

function GoogleFormImportDialog({ open, onClose, onImport, googleSession }) {
    const [formInput, setFormInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [loggingOut, setLoggingOut] = useState(false);

    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const { authenticated, user, logout, redirectToLogin, checkSession } = googleSession;

    useEffect(() => {
        if (open) {
            checkSession();
        }
    }, [open, checkSession]);

    useEffect(() => {
        if (open && !googleSession.loading && !authenticated) {
            redirectToLogin();
        }
    }, [open, googleSession.loading, authenticated, redirectToLogin]);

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
        redirectToLogin();
    }, [logout, redirectToLogin]);

    const handleImport = useCallback(async () => {
        setError('');

        const formId = extractFormId(formInput);
        if (!formId) {
            setError('กรุณาใส่ Google Form ID หรือ URL ที่ถูกต้อง');
            return;
        }

        setLoading(true);

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000);

            const response = await fetch(`/google/form/${encodeURIComponent(formId)}`, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                signal: controller.signal,
            });

            clearTimeout(timeoutId);

            const data = await response.json();

            if (!response.ok) {
                if (response.status === 401 || data.authenticated === false) {
                    redirectToLogin();
                    return;
                }
                throw new Error(data.error || 'เกิดข้อผิดพลาดในการดึงข้อมูล');
            }

            onImport(data);
            handleClose();

        } catch (err) {
            if (err.name === 'AbortError') {
                setError('หมดเวลาในการเชื่อมต่อ กรุณาลองใหม่');
            } else {
                setError(err.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่');
            }
        } finally {
            setLoading(false);
        }
    }, [formInput, onImport, handleClose, redirectToLogin]);

    if (googleSession.loading || !authenticated) {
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
                    }
                }}
            >
                <DialogContent>
                    <Box sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        py: { xs: 6, sm: 4 },
                        minHeight: isMobile ? '50vh' : 'auto',
                    }}>
                        <CircularProgress size={48} sx={{ color: '#673ab7' }} />
                        <Typography sx={{ mt: 3, fontSize: { xs: '1rem', sm: '0.95rem' } }}>
                            {googleSession.loading ? 'กำลังตรวจสอบ...' : 'กำลังเปลี่ยนเส้นทางไปยัง Google...'}
                        </Typography>
                    </Box>
                </DialogContent>
            </Dialog>
        );
    }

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
                }
            }}
        >
            {/* Header with close button for mobile */}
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
                        นำเข้าจาก Google Form
                    </Typography>
                </Box>
                {isMobile && (
                    <IconButton
                        onClick={handleClose}
                        disabled={loading || loggingOut}
                        size="small"
                        sx={{ ml: 1 }}
                    >
                        <CloseIcon />
                    </IconButton>
                )}
            </DialogTitle>

            <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 3 } }}>
                {/* Google Account Info - Responsive Layout */}
                <Paper
                    variant="outlined"
                    sx={{
                        p: { xs: 1.5, sm: 2 },
                        mb: { xs: 2, sm: 3 },
                        bgcolor: 'grey.50',
                        borderRadius: 2,
                    }}
                >
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: { xs: 'column', sm: 'row' },
                            alignItems: { xs: 'flex-start', sm: 'center' },
                            justifyContent: 'space-between',
                            gap: { xs: 1.5, sm: 2 },
                        }}
                    >
                        {/* User Info */}
                        <Box sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            width: { xs: '100%', sm: 'auto' },
                            minWidth: 0, // Allow text truncation
                        }}>
                            <Avatar
                                src={user?.picture}
                                alt={user?.name}
                                sx={{
                                    width: { xs: 36, sm: 40 },
                                    height: { xs: 36, sm: 40 },
                                    flexShrink: 0,
                                }}
                            >
                                <GoogleIcon />
                            </Avatar>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Typography
                                    variant="body2"
                                    fontWeight="medium"
                                    sx={{
                                        fontSize: { xs: '0.875rem', sm: '0.9rem' },
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}
                                >
                                    {user?.name || 'Google Account'}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{
                                        display: 'block',
                                        fontSize: { xs: '0.75rem', sm: '0.8rem' },
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}
                                >
                                    {user?.email}
                                </Typography>
                            </Box>
                        </Box>

                        {/* Logout Button */}
                        <Button
                            size="small"
                            color="inherit"
                            startIcon={<LogoutIcon sx={{ fontSize: { xs: 16, sm: 18 } }} />}
                            onClick={handleLogout}
                            disabled={loggingOut || loading}
                            sx={{
                                alignSelf: { xs: 'flex-end', sm: 'center' },
                                fontSize: { xs: '0.8rem', sm: '0.85rem' },
                                py: 0.5,
                                px: 1.5,
                                minWidth: 'auto',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {loggingOut ? 'กำลังออก...' : 'เปลี่ยนบัญชี'}
                        </Button>
                    </Box>
                </Paper>

                <Divider sx={{ mb: { xs: 2, sm: 2 } }} />

                {/* Instructions */}
                <Box sx={{ mb: { xs: 2, sm: 2 } }}>
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                            fontSize: { xs: '0.85rem', sm: '0.9rem' },
                            lineHeight: 1.6,
                            mb: 1,
                        }}
                    >
                        วาง URL หรือ Form ID ของ Google Form ที่ต้องการนำเข้า
                    </Typography>
                    <Alert
                        severity="info"
                        sx={{
                            py: { xs: 0.5, sm: 1 },
                            px: { xs: 1.5, sm: 2 },
                            '& .MuiAlert-message': {
                                fontSize: { xs: '0.8rem', sm: '0.85rem' },
                            },
                            '& .MuiAlert-icon': {
                                fontSize: { xs: '1.2rem', sm: '1.4rem' },
                            }
                        }}
                    >
                        รองรับเฉพาะคำถามแบบเลือกตอบ (Multiple Choice) เท่านั้น
                    </Alert>
                </Box>

                {/* Input Field */}
                <TextField
                    autoFocus={!isMobile}
                    fullWidth
                    label="Google Form URL หรือ Form ID"
                    placeholder={isMobile
                        ? "วาง URL หรือ Form ID"
                        : "https://docs.google.com/forms/d/xxxxx หรือ Form ID"
                    }
                    value={formInput}
                    onChange={(e) => setFormInput(e.target.value)}
                    disabled={loading}
                    error={!!error}
                    helperText={error}
                    sx={{
                        '& .MuiInputBase-input': {
                            fontSize: { xs: '0.95rem', sm: '1rem' },
                            py: { xs: 1.5, sm: 1.75 },
                        },
                        '& .MuiInputLabel-root': {
                            fontSize: { xs: '0.9rem', sm: '1rem' },
                        },
                        '& .MuiFormHelperText-root': {
                            fontSize: { xs: '0.75rem', sm: '0.8rem' },
                            mx: 0,
                        },
                    }}
                    InputProps={{
                        sx: {
                            borderRadius: 2,
                        }
                    }}
                />

                {/* Loading Indicator */}
                {loading && (
                    <Box sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        mt: { xs: 2, sm: 2 },
                        py: { xs: 2, sm: 1 },
                    }}>
                        <CircularProgress size={24} sx={{ color: '#673ab7' }} />
                        <Typography sx={{
                            ml: 1.5,
                            fontSize: { xs: '0.9rem', sm: '0.95rem' },
                            color: 'text.secondary',
                        }}>
                            กำลังดึงข้อมูล...
                        </Typography>
                    </Box>
                )}
            </DialogContent>

            {/* Actions - Sticky on mobile */}
            <DialogActions
                sx={{
                    px: { xs: 2, sm: 3 },
                    py: { xs: 2, sm: 2 },
                    borderTop: '1px solid',
                    borderColor: 'divider',
                    gap: 1,
                    flexDirection: { xs: 'column-reverse', sm: 'row' },
                    '& > button': {
                        width: { xs: '100%', sm: 'auto' },
                        py: { xs: 1.25, sm: 1 },
                        fontSize: { xs: '0.95rem', sm: '0.9rem' },
                    }
                }}
            >
                <Button
                    onClick={handleClose}
                    disabled={loading || loggingOut}
                    variant={isMobile ? "outlined" : "text"}
                    sx={{
                        borderRadius: 2,
                        order: { xs: 2, sm: 1 },
                    }}
                >
                    ยกเลิก
                </Button>
                <Button
                    onClick={handleImport}
                    variant="contained"
                    disabled={loading || loggingOut || !formInput.trim()}
                    sx={{
                        borderRadius: 2,
                        order: { xs: 1, sm: 2 },
                        bgcolor: '#673ab7',
                        '&:hover': {
                            bgcolor: '#5e35b1',
                        },
                        '&.Mui-disabled': {
                            bgcolor: 'action.disabledBackground',
                        }
                    }}
                >
                    {loading ? 'กำลังนำเข้า...' : 'นำเข้า'}
                </Button>
            </DialogActions>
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
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const handleSave = () => form.post(store().url);

    const handleGoogleFormImport = useCallback((data) => {
        try {
            const startingOrder = form.data.questions.length + 1;
            const transformed = transformGoogleFormData(data, startingOrder);

            if (transformed.questions.length === 0) {
                setSnackbar({
                    open: true,
                    message: 'ไม่พบคำถามแบบเลือกตอบ (Multiple Choice) ในแบบฟอร์มนี้',
                    severity: 'warning',
                });
                return;
            }

            const updates = {};

            if (!form.data.title && transformed.title) {
                updates.title = transformed.title;
            }

            if (!form.data.description && transformed.description) {
                updates.description = transformed.description;
            }

            updates.questions = [...form.data.questions, ...transformed.questions];

            Object.entries(updates).forEach(([key, value]) => {
                form.setData(key, value);
            });

            setSnackbar({
                open: true,
                message: `นำเข้าสำเร็จ ${transformed.questions.length} คำถาม`,
                severity: 'success',
            });

        } catch (err) {
            setSnackbar({
                open: true,
                message: err.message || 'เกิดข้อผิดพลาดในการนำเข้า',
                severity: 'error',
            });
        }
    }, [form]);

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
            <Paper sx={{ p: { xs: 2, sm: 4 }, borderTop: "8px solid #673ab7", borderRadius: 3 }}>
                <TextField
                    fullWidth
                    variant="standard"
                    required
                    label="ชื่อแบบแบบทดสอบ"
                    value={form.data.title || ''}
                    error={!!form.errors.title}
                    helperText={form.errors.title}
                    onChange={(e) => form.setData("title", e.target.value)}
                    sx={{ mb: 2 }}
                />

                <TextField
                    fullWidth
                    variant="standard"
                    label="คำอธิบาย"
                    value={form.data.description || ''}
                    onChange={(e) => form.setData("description", e.target.value)}
                />

                {/* Import Button - Responsive */}
                <Box sx={{
                    mt: 3,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: { xs: 'stretch', sm: 'flex-end' },
                    alignItems: { xs: 'stretch', sm: 'center' },
                    gap: 2
                }}>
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
                                }
                            }}
                        />
                    )}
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
                        นำเข้าจาก Google Form
                    </Button>
                </Box>
            </Paper>

            {/* DragDrop */}
            <DragDropContext
                onDragEnd={(result) => {
                    if (!result.destination) return;
                    const items = [...form.data.questions];
                    const [moved] = items.splice(result.source.index, 1);
                    items.splice(result.destination.index, 0, moved);
                    form.setData(
                        "questions",
                        items.map((q, i) => ({ ...q, order: i + 1 }))
                    );
                }}
            >
                <Droppable droppableId="droppable">
                    {(provided) => (
                        <div ref={provided.innerRef} {...provided.droppableProps}>
                            {form.data.questions.map((q, qi) => (
                                <Draggable
                                    key={qi}
                                    draggableId={String(qi)}
                                    index={qi}
                                >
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

            <Box sx={{ textAlign: "center", mt: 4 }}>
                {form.errors?.questions && (
                    <Typography sx={{ color: "red", mt: 1, fontSize: 13 }}>
                        {form.errors.questions}
                    </Typography>
                )}

                <Box sx={{
                    textAlign: "center",
                    mt: 4,
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 2,
                    flexWrap: 'wrap'
                }}>
                    <Button variant="contained" onClick={() => addQuestion("choice")}>
                        เพิ่มคำถามแบบเลือกตอบ
                    </Button>
                    <Button
                        variant="contained"
                        color="secondary"
                        onClick={() => addQuestion("answer")}
                    >
                        เพิ่มคำถามแบบเขียนตอบ
                    </Button>
                </Box>
            </Box>

            {/* Save */}
            <Box sx={{ textAlign: "center", mt: 4 }}>
                <Button
                    variant="contained"
                    color="success"
                    size="large"
                    onClick={handleSave}
                    disabled={form.processing}
                >
                    บันทึกแบบแบบทดสอบ
                </Button>
            </Box>

            {/* Google Form Import Dialog */}
            <GoogleFormImportDialog
                open={importDialogOpen}
                onClose={() => setImportDialogOpen(false)}
                onImport={handleGoogleFormImport}
                googleSession={googleSession}
            />

            {/* Snackbar */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={5000}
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
