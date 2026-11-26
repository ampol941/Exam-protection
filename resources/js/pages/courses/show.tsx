import PageHeader from '@/components/courses/PageHeader';
import { COURSE_STATUS, formatScore, type CourseStatus } from '@/components/courses/status';
import AuthLayout from '@/layouts/AuthLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AddIcon from '@mui/icons-material/Add';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import QuizOutlinedIcon from '@mui/icons-material/QuizOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    IconButton,
    LinearProgress,
    MenuItem,
    Paper,
    Stack,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tabs,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { useState } from 'react';

type Item = {
    id: number;
    is_published: boolean;
    exam: {
        id: string;
        form_id: string;
        title: string;
        questions_count: number;
        max_score: number;
        finished_count: number;
        in_progress_count: number;
        released: boolean;
        retake_open: boolean;
    };
};
type Student = { id: number; student_number: string; name: string; classroom: string | null; done: number };
type Props = {
    course: {
        id: number;
        title: string;
        description: string | null;
        status: CourseStatus;
        subject: { code: string; name: string };
        term: string;
        classrooms: string[];
    };
    items: Item[];
    students: Student[];
    publishedCount: number;
    forms: { id: string; title: string; exam_id: string }[];
};

export default function CourseShow({ course, items, students, publishedCount, forms }: Props) {
    const [tab, setTab] = useState(0);
    const [attachOpen, setAttachOpen] = useState(false);
    const [confirm, setConfirm] = useState<Item | null>(null);
    const status = COURSE_STATUS[course.status];
    const base = `/courses/${course.id}`;
    const opts = { preserveScroll: true };

    return (
        <AuthLayout mode={1}>
            <Head title={course.title} />
            <PageHeader
                overline={`${course.subject.code} • ภาคเรียนที่ ${course.term}`}
                title={course.title}
                subtitle={
                    course.classrooms.length
                        ? `ชั้นเรียน: ${course.classrooms.join(', ')}`
                        : 'ยังไม่ได้มอบให้ชั้นเรียน นักเรียนจะยังไม่เห็นรายวิชานี้'
                }
                actions={
                    <>
                        <Chip label={status.label} color={status.color} sx={{ alignSelf: 'center' }} />
                        <Button
                            component={Link}
                            href={`${base}/scores`}
                            variant="contained"
                            startIcon={<TableChartOutlinedIcon />}
                            sx={{ borderRadius: 2 }}
                        >
                            สรุปคะแนนสอบ
                        </Button>
                        <Button
                            component={Link}
                            href={`${base}/edit`}
                            variant="outlined"
                            startIcon={<SettingsOutlinedIcon />}
                            sx={{ borderRadius: 2 }}
                        >
                            ตั้งค่ารายวิชา
                        </Button>
                    </>
                }
            />

            {course.status === 'draft' && (
                <Alert severity="info" sx={{ mb: 2 }}>
                    รายวิชานี้ยังเป็นฉบับร่าง นักเรียนยังไม่เห็น เมื่อเตรียมข้อสอบเสร็จ ให้เปลี่ยนสถานะเป็น "{COURSE_STATUS.published.label}"
                    ที่ปุ่มตั้งค่ารายวิชา
                </Alert>
            )}

            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
                <Tab label={`ข้อสอบ (${items.length})`} />
                <Tab label={`นักเรียน (${students.length})`} />
            </Tabs>

            {tab === 0 && (
                <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
                    {items.length === 0 && (
                        <Box sx={{ p: 3, textAlign: 'center' }}>
                            <QuizOutlinedIcon color="disabled" sx={{ fontSize: 48 }} />
                            <Typography color="text.secondary" sx={{ mt: 1 }}>
                                ยังไม่มีข้อสอบในรายวิชานี้ สร้างข้อสอบใหม่ หรือเพิ่มแบบทดสอบที่สร้างไว้แล้ว
                            </Typography>
                        </Box>
                    )}

                    {items.map((item, index) => (
                        <ExamRow
                            key={item.id}
                            item={item}
                            first={index === 0}
                            last={index === items.length - 1}
                            base={base}
                            onRemove={() => setConfirm(item)}
                        />
                    ))}

                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{ p: 1.5, borderTop: items.length ? 1 : 0, borderColor: 'divider' }}
                    >
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            component={Link}
                            href={`/forms/create?course=${course.id}`}
                            sx={{ borderRadius: 2 }}
                        >
                            สร้างข้อสอบใหม่ในรายวิชานี้
                        </Button>
                        <Button variant="outlined" startIcon={<PlaylistAddIcon />} onClick={() => setAttachOpen(true)} sx={{ borderRadius: 2 }}>
                            เพิ่มข้อสอบเข้ารายวิชา
                        </Button>
                    </Stack>
                </Paper>
            )}

            {tab === 1 && (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
                    {students.length === 0 ? (
                        <Alert severity="info" sx={{ m: 2 }}>
                            ยังไม่มีนักเรียน เลือกชั้นเรียนที่ปุ่มตั้งค่ารายวิชา นักเรียนในชั้นนั้นจะถูกเพิ่มให้อัตโนมัติ
                        </Alert>
                    ) : (
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>เลขประจำตัว</TableCell>
                                    <TableCell>ชื่อ-นามสกุล</TableCell>
                                    <TableCell>ชั้น/ห้อง</TableCell>
                                    <TableCell sx={{ minWidth: 160 }}>สอบแล้ว</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {students.map((s) => (
                                    <TableRow key={s.id}>
                                        <TableCell>{s.student_number}</TableCell>
                                        <TableCell>{s.name}</TableCell>
                                        <TableCell>{s.classroom ?? '-'}</TableCell>
                                        <TableCell>
                                            <Stack direction="row" spacing={1} alignItems="center">
                                                <LinearProgress
                                                    variant="determinate"
                                                    value={publishedCount ? (s.done * 100) / publishedCount : 0}
                                                    sx={{ flex: 1, height: 6, borderRadius: 3 }}
                                                />
                                                <Typography variant="caption">
                                                    {s.done}/{publishedCount}
                                                </Typography>
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </TableContainer>
            )}

            {attachOpen && <AttachDialog courseId={course.id} forms={forms} onClose={() => setAttachOpen(false)} />}

            <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
                <DialogTitle>นำ "{confirm?.exam.title}" ออกจากรายวิชา</DialogTitle>
                <DialogContent>
                    <DialogContentText>ข้อสอบและผลสอบยังอยู่ในหน้าแบบทดสอบ นำกลับเข้ามาใหม่ได้</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirm(null)}>ยกเลิก</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => {
                            if (confirm) router.delete(`${base}/items/${confirm.id}`, opts);
                            setConfirm(null);
                        }}
                    >
                        นำออก
                    </Button>
                </DialogActions>
            </Dialog>
        </AuthLayout>
    );
}

function ExamRow({ item, first, last, base, onRemove }: { item: Item; first: boolean; last: boolean; base: string; onRemove: () => void }) {
    const opts = { preserveScroll: true };
    const { exam } = item;

    return (
        <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'stretch', sm: 'center' }}
            spacing={1}
            sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider', opacity: item.is_published ? 1 : 0.6 }}
        >
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                <QuizOutlinedIcon color="secondary" />
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ overflowWrap: 'anywhere' }}>{exam.title}</Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center" sx={{ mt: 0.25 }}>
                        {!item.is_published && <Chip size="small" label="ซ่อนอยู่" />}
                        {exam.in_progress_count > 0 && <Chip size="small" color="info" label={`กำลังสอบ ${exam.in_progress_count} คน`} />}
                        {exam.released && <Chip size="small" color="success" variant="outlined" label="เผยแพร่ผลแล้ว" />}
                        {exam.retake_open && <Chip size="small" color="warning" variant="outlined" label="เปิดสอบแก้" />}
                        <Typography variant="caption" color="text.secondary">
                            {exam.questions_count} ข้อ • เต็ม {formatScore(exam.max_score)} • ส่งแล้ว {exam.finished_count} คน
                        </Typography>
                    </Stack>
                </Box>
            </Stack>
            <Stack direction="row" justifyContent="flex-end" sx={{ flexShrink: 0 }}>
                <IconButton
                    size="small"
                    disabled={first}
                    onClick={() => router.patch(`${base}/items/${item.id}`, { direction: 'up' }, opts)}
                    aria-label="เลื่อนขึ้น"
                >
                    <ArrowUpwardIcon fontSize="small" />
                </IconButton>
                <IconButton
                    size="small"
                    disabled={last}
                    onClick={() => router.patch(`${base}/items/${item.id}`, { direction: 'down' }, opts)}
                    aria-label="เลื่อนลง"
                >
                    <ArrowDownwardIcon fontSize="small" />
                </IconButton>
                <Tooltip title={item.is_published ? 'ซ่อนจากนักเรียน' : 'แสดงให้นักเรียนเห็น'}>
                    <IconButton size="small" onClick={() => router.patch(`${base}/items/${item.id}`, { is_published: !item.is_published }, opts)}>
                        {item.is_published ? <VisibilityOutlinedIcon fontSize="small" /> : <VisibilityOffOutlinedIcon fontSize="small" />}
                    </IconButton>
                </Tooltip>
                <Tooltip title="แก้ไขข้อสอบ">
                    <IconButton size="small" component={Link} href={`/forms/${exam.form_id}/edit`}>
                        <EditOutlinedIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
                <Tooltip title="หน้าคุมสอบ / ดูคะแนน">
                    <IconButton size="small" color="primary" component={Link} href={`/exams/${exam.id}/monitor`}>
                        <MonitorHeartOutlinedIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
                <Tooltip title="นำออกจากรายวิชา">
                    <IconButton size="small" onClick={onRemove}>
                        <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Stack>
        </Stack>
    );
}

function AttachDialog({ courseId, forms, onClose }: { courseId: number; forms: Props['forms']; onClose: () => void }) {
    const form = useForm({ form_id: forms[0]?.id ?? '' });

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle>เพิ่มข้อสอบเข้ารายวิชา</DialogTitle>
            <DialogContent>
                {forms.length === 0 ? (
                    <Alert severity="info" sx={{ mt: 1 }}>
                        แบบทดสอบของคุณอยู่ในรายวิชาครบแล้ว กด "สร้างข้อสอบใหม่ในรายวิชานี้" แทน
                    </Alert>
                ) : (
                    <TextField
                        select
                        fullWidth
                        sx={{ mt: 1 }}
                        label="แบบทดสอบ"
                        value={form.data.form_id}
                        onChange={(e) => form.setData('form_id', e.target.value)}
                        error={!!form.errors.form_id}
                        helperText={form.errors.form_id || 'เลือกได้เฉพาะแบบทดสอบที่ยังไม่อยู่ในรายวิชาใด นักเรียนที่ลงทะเบียนรายวิชาเข้าสอบได้ทันที'}
                    >
                        {forms.map((f) => (
                            <MenuItem key={f.id} value={f.id}>
                                {f.title}
                            </MenuItem>
                        ))}
                    </TextField>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>ยกเลิก</Button>
                {forms.length > 0 && (
                    <Button
                        variant="contained"
                        disabled={form.processing || !form.data.form_id}
                        onClick={() => form.post(`/courses/${courseId}/exams`, { preserveScroll: true, onSuccess: onClose })}
                    >
                        เพิ่ม
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
}
