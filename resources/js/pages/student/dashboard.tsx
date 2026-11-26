import { useState } from 'react';
import {
    Alert,
    Avatar,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CardActionArea,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    LinearProgress,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import SchoolIcon from '@mui/icons-material/School';
import LogoutIcon from '@mui/icons-material/Logout';
import KeyIcon from '@mui/icons-material/Key';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import QuizOutlinedIcon from '@mui/icons-material/QuizOutlined';
import InAppBrowserGuard from '@/components/exams/InAppBrowserGuard';
import NotificationBell from '@/components/NotificationBell';
import { useInAppBrowser } from '@/lib/inAppBrowser';
import FeedbackPrompt from '@/components/FeedbackPrompt';

type Exam = {
    id: string;
    title: string;
    description?: string | null;
    questions_count: number;
    time_limit_minutes: number;
    // retake = ส่งแล้วแต่ไม่ผ่าน และอาจารย์เปิดสอบแก้อยู่
    status: 'not_started' | 'started' | 'paused' | 'finished' | 'banned' | 'retake';
    closed: boolean;
    score: number | null;
};

type Course = {
    id: number;
    title: string;
    subject_code: string;
    term: string;
    teacher: string;
    archived: boolean;
    progress: { done: number; total: number; percent: number };
};

type Props = {
    courses: Course[];
    student: { student_number: string; first_name: string; last_name: string; classroom: string | null };
    pending: Exam[];
    done: Exam[];
};

const STATUS: Record<Exam['status'], { label: string; color: 'default' | 'info' | 'warning' | 'success' | 'error' }> = {
    not_started: { label: 'ยังไม่ได้สอบ', color: 'default' },
    started: { label: 'กำลังสอบ', color: 'info' },
    paused: { label: 'ถูกพัก รออาจารย์', color: 'warning' },
    finished: { label: 'สอบแล้ว', color: 'success' },
    banned: { label: 'ถูกระงับ', color: 'error' },
    retake: { label: 'ไม่ผ่าน — สอบแก้ได้', color: 'warning' },
};

function ExamCard({ exam }: { exam: Exam }) {
    const status = STATUS[exam.status];
    const action =
        exam.status === 'finished'
            ? 'ดูผลสอบ'
            : exam.status === 'retake'
              ? 'สอบแก้'
              : exam.status === 'not_started'
                ? 'เข้าสอบ'
                : exam.status === 'banned'
                  ? null
                  : 'ทำต่อ';

    return (
        <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                    <Typography fontWeight={700}>{exam.title}</Typography>
                    <Chip size="small" label={exam.closed ? 'ปิดแล้ว' : status.label} color={exam.closed ? 'default' : status.color} />
                </Stack>
                {exam.description && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {exam.description}
                    </Typography>
                )}
                <Stack direction="row" spacing={2} sx={{ mt: 1.5, color: 'text.secondary' }} flexWrap="wrap" useFlexGap>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <QuizOutlinedIcon fontSize="small" />
                        <Typography variant="body2">{exam.questions_count} ข้อ</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <TimerOutlinedIcon fontSize="small" />
                        <Typography variant="body2">{exam.time_limit_minutes} นาที</Typography>
                    </Stack>
                    {exam.score !== null && (
                        <Typography variant="body2" fontWeight={700} color="success.main">
                            ได้ {exam.score} คะแนน
                        </Typography>
                    )}
                </Stack>
                {action && !exam.closed && (
                    <Button
                        component={Link}
                        href={`/exams/${exam.id}/join`}
                        variant={exam.status === 'finished' ? 'outlined' : 'contained'}
                        color={exam.status === 'retake' ? 'warning' : 'primary'}
                        fullWidth
                        sx={{ mt: 2, borderRadius: 2, fontWeight: 600 }}
                    >
                        {action}
                    </Button>
                )}
            </CardContent>
        </Card>
    );
}

function CourseCard({ course }: { course: Course }) {
    return (
        <Card variant="outlined" sx={{ borderRadius: 3, opacity: course.archived ? 0.75 : 1 }}>
            <CardActionArea component={Link} href={`/student/courses/${course.id}`}>
                <CardContent>
                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                        <Typography variant="body2" color="primary" fontWeight={600}>
                            {course.subject_code} • ภาค {course.term}
                        </Typography>
                        {course.archived && <Chip size="small" label="จบภาคแล้ว" />}
                    </Stack>
                    <Typography fontWeight={700} sx={{ mt: 0.5 }}>
                        {course.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        ผู้สอน {course.teacher}
                    </Typography>
                    <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1.5 }}>
                        <LinearProgress variant="determinate" value={course.progress.percent} sx={{ flex: 1, height: 8, borderRadius: 4 }} />
                        <Typography variant="caption" color="text.secondary">
                            {course.progress.done}/{course.progress.total}
                        </Typography>
                    </Stack>
                </CardContent>
            </CardActionArea>
        </Card>
    );
}

function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const form = useForm({ current_password: '', password: '', password_confirmation: '' });

    const close = () => {
        form.reset();
        form.clearErrors();
        onClose();
    };

    return (
        <Dialog open={open} onClose={close} fullWidth maxWidth="xs">
            <DialogTitle>เปลี่ยนรหัสผ่าน</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ mt: 1 }}>
                    {(['current_password', 'password', 'password_confirmation'] as const).map((field) => (
                        <TextField
                            key={field}
                            type="password"
                            label={{ current_password: 'รหัสผ่านเดิม', password: 'รหัสผ่านใหม่', password_confirmation: 'ยืนยันรหัสผ่านใหม่' }[field]}
                            autoComplete={field === 'current_password' ? 'current-password' : 'new-password'}
                            value={form.data[field]}
                            onChange={(e) => form.setData(field, e.target.value)}
                            error={!!form.errors[field]}
                            helperText={form.errors[field]}
                            fullWidth
                        />
                    ))}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={close}>ยกเลิก</Button>
                <Button
                    variant="contained"
                    disabled={form.processing}
                    onClick={() => form.put('/student/password', { preserveScroll: true, onSuccess: close })}
                >
                    บันทึก
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default function StudentDashboard({ courses, student, pending, done }: Props) {
    const { flash } = usePage().props as { flash?: { success?: string; error?: string } };
    const inAppBrowser = useInAppBrowser();
    const [passwordOpen, setPasswordOpen] = useState(false);

    return (
        <Box sx={{ background: '#f6f6f6', minHeight: '100vh', py: { xs: 2, sm: 4 }, px: 2 }}>
            <Box sx={{ maxWidth: 760, mx: 'auto' }}>
                <Card sx={{ borderRadius: 3, mb: 3 }}>
                    <CardContent>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'flex-start', sm: 'center' }}>
                            <Avatar sx={{ bgcolor: 'primary.main', width: 52, height: 52 }}>
                                <SchoolIcon />
                            </Avatar>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography variant="h6" fontWeight={700}>
                                    {student.first_name} {student.last_name}
                                </Typography>
                                <Typography color="text.secondary">
                                    เลขประจำตัว {student.student_number} • ชั้น {student.classroom ?? '-'}
                                </Typography>
                            </Box>
                            <Stack direction="row" spacing={1} alignItems="center">
                                <NotificationBell />
                                <Button size="small" startIcon={<KeyIcon />} onClick={() => setPasswordOpen(true)}>
                                    เปลี่ยนรหัสผ่าน
                                </Button>
                                <Button size="small" color="inherit" startIcon={<LogoutIcon />} onClick={() => router.post('/student/logout')}>
                                    ออกจากระบบ
                                </Button>
                            </Stack>
                        </Stack>
                    </CardContent>
                </Card>

                <FeedbackPrompt />

                {flash?.error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {flash.error}
                    </Alert>
                )}
                {flash?.success && (
                    <Alert severity="success" sx={{ mb: 2 }}>
                        {flash.success}
                    </Alert>
                )}

                {courses.length > 0 && (
                    <>
                        <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
                            รายวิชาของฉัน ({courses.length})
                        </Typography>
                        <Stack spacing={1.5} sx={{ mb: 4 }}>
                            {courses.map((course) => (
                                <CourseCard key={course.id} course={course} />
                            ))}
                        </Stack>
                    </>
                )}

                <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
                    ข้อสอบที่ยังไม่ได้สอบ ({pending.length})
                </Typography>
                <Stack spacing={1.5} sx={{ mb: 4 }}>
                    {pending.length === 0 ? (
                        <Alert severity="info">ตอนนี้ไม่มีข้อสอบที่ต้องทำ</Alert>
                    ) : (
                        pending.map((exam) => <ExamCard key={exam.id} exam={exam} />)
                    )}
                </Stack>

                {done.length > 0 && (
                    <>
                        <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
                            สอบแล้ว ({done.length})
                        </Typography>
                        <Stack spacing={1.5}>
                            {done.map((exam) => (
                                <ExamCard key={exam.id} exam={exam} />
                            ))}
                        </Stack>
                    </>
                )}
            </Box>

            <ChangePasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
            <InAppBrowserGuard kind={inAppBrowser} />
        </Box>
    );
}
