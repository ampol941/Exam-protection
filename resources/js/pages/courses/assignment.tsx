import { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    Grid,
    List,
    ListItemButton,
    ListItemText,
    MenuItem,
    Paper,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import { Head, Link, router, useForm } from '@inertiajs/react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import RichText from '@/components/courses/RichText';
import { FileList, type FileInfo } from '@/components/courses/FileField';
import { SUBMISSION_STATUS, formatDateTime, formatDue, formatScore } from '@/components/courses/status';

type Row = { id: number; student_number: string; name: string; classroom: string | null; status: 'missing' | 'submitted' | 'graded'; late: boolean; score: number | null };
type Props = {
    course: { id: number; title: string };
    assignment: { id: number; title: string; instructions: string | null; max_score: number; due_at: string | null; allow_late: boolean; attachments: FileInfo[] };
    students: Row[];
    selected: {
        id: number;
        student_number: string;
        name: string;
        classroom: string | null;
        submission: {
            content: string | null;
            submitted_at: string | null;
            late: boolean;
            score: number | null;
            feedback: string | null;
            graded_at: string | null;
            attachments: FileInfo[];
        } | null;
    } | null;
};

type Filter = 'all' | 'submitted' | 'missing' | 'graded';

export default function AssignmentGrading({ course, assignment, students, selected }: Props) {
    const [filter, setFilter] = useState<Filter>('all');
    const base = `/courses/${course.id}/assignments/${assignment.id}`;
    const counts = useMemo(
        () => ({
            submitted: students.filter((s) => s.status === 'submitted').length,
            graded: students.filter((s) => s.status === 'graded').length,
            missing: students.filter((s) => s.status === 'missing').length,
        }),
        [students],
    );
    const visible = filter === 'all' ? students : students.filter((s) => s.status === filter);
    const open = (id: number) => router.get(base, { student: id }, { preserveScroll: true, preserveState: true, only: ['selected', 'students'] });

    return (
        <AuthLayout mode={1}>
            <Head title={`ตรวจงาน: ${assignment.title}`} />
            <Button component={Link} href={`/courses/${course.id}`} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>
                {course.title}
            </Button>
            <PageHeader
                overline="ตรวจงาน"
                title={assignment.title}
                subtitle={`คะแนนเต็ม ${formatScore(assignment.max_score)} • ${formatDue(assignment.due_at)}${assignment.allow_late ? '' : ' (ไม่รับงานช้า)'}`}
                actions={
                    <Stack direction="row" spacing={1}>
                        <Chip color="info" label={`รอตรวจ ${counts.submitted}`} />
                        <Chip color="success" label={`ตรวจแล้ว ${counts.graded}`} />
                        <Chip label={`ยังไม่ส่ง ${counts.missing}`} />
                    </Stack>
                }
            />

            {(assignment.instructions || assignment.attachments.length > 0) && (
                <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 3 }}>
                    {assignment.instructions && <RichText text={assignment.instructions} />}
                    <FileList files={assignment.attachments} />
                </Paper>
            )}

            {students.length === 0 ? (
                <Alert severity="info">ยังไม่มีนักเรียนลงทะเบียนในรายวิชานี้</Alert>
            ) : (
                <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 4 }}>
                        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
                            <Box sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
                                <TextField select size="small" fullWidth value={filter} onChange={(e) => setFilter(e.target.value as Filter)} label="แสดง">
                                    <MenuItem value="all">ทั้งหมด ({students.length})</MenuItem>
                                    <MenuItem value="submitted">รอตรวจ ({counts.submitted})</MenuItem>
                                    <MenuItem value="graded">ตรวจแล้ว ({counts.graded})</MenuItem>
                                    <MenuItem value="missing">ยังไม่ส่ง ({counts.missing})</MenuItem>
                                </TextField>
                            </Box>
                            <List disablePadding sx={{ maxHeight: { md: '65vh' }, overflowY: 'auto' }}>
                                {visible.map((s) => (
                                    <ListItemButton key={s.id} selected={selected?.id === s.id} onClick={() => open(s.id)} divider>
                                        <ListItemText primary={s.name} secondary={s.student_number} />
                                        <Stack alignItems="flex-end" spacing={0.5}>
                                            <Chip
                                                size="small"
                                                color={SUBMISSION_STATUS[s.status].color}
                                                label={s.status === 'graded' ? formatScore(s.score) : SUBMISSION_STATUS[s.status].label}
                                            />
                                            {s.late && <Chip size="small" color="warning" variant="outlined" label="ส่งช้า" />}
                                        </Stack>
                                    </ListItemButton>
                                ))}
                            </List>
                        </Paper>
                    </Grid>
                    <Grid size={{ xs: 12, md: 8 }}>
                        {selected ? (
                            <SubmissionPanel key={selected.id} base={base} assignment={assignment} selected={selected} students={students} onNext={open} />
                        ) : (
                            <Alert severity="info">เลือกนักเรียนจากรายชื่อ</Alert>
                        )}
                    </Grid>
                </Grid>
            )}
        </AuthLayout>
    );
}

function SubmissionPanel({
    base,
    assignment,
    selected,
    students,
    onNext,
}: {
    base: string;
    assignment: Props['assignment'];
    selected: NonNullable<Props['selected']>;
    students: Row[];
    onNext: (id: number) => void;
}) {
    const sub = selected.submission;
    const form = useForm({
        student_id: selected.id,
        score: sub?.score !== null && sub?.score !== undefined ? String(sub.score) : '',
        feedback: sub?.feedback ?? '',
    });
    const [goNext, setGoNext] = useState(false);

    useEffect(() => setGoNext(false), [selected.id]);

    // นักเรียนคนถัดไปที่ส่งแล้วแต่ยังไม่ตรวจ ต่อจากคนปัจจุบัน
    const nextPending = () => {
        const index = students.findIndex((s) => s.id === selected.id);
        const order = [...students.slice(index + 1), ...students.slice(0, index)];
        return order.find((s) => s.status === 'submitted');
    };

    const save = (score: string | null, next: boolean) => {
        setGoNext(next);
        form.transform((d) => ({ ...d, score: score === null || score === '' ? null : Number(score) }));
        form.post(`${base}/grade`, {
            preserveScroll: true,
            onSuccess: () => {
                const target = next ? nextPending() : undefined;
                if (target) onNext(target.id);
            },
        });
    };

    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
            <Typography variant="h6" fontWeight={700}>
                {selected.name}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
                {selected.student_number} • {selected.classroom ?? '-'}
            </Typography>

            {sub?.submitted_at ? (
                <Stack spacing={2} sx={{ mb: 3 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="body2" color="text.secondary">
                            ส่งเมื่อ {formatDateTime(sub.submitted_at)}
                        </Typography>
                        {sub.late && <Chip size="small" color="warning" label="ส่งช้า" />}
                    </Stack>
                    {sub.content && (
                        <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
                            <RichText text={sub.content} />
                        </Box>
                    )}
                    {sub.attachments.length > 0 && <FileList files={sub.attachments} />}
                </Stack>
            ) : (
                <Alert severity="warning" sx={{ mb: 3 }}>
                    นักเรียนยังไม่ได้ส่งงาน ให้คะแนนได้ เช่น 0 สำหรับคนที่ไม่ส่ง
                </Alert>
            )}

            <Stack spacing={2}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                    <TextField
                        label={`คะแนน (เต็ม ${formatScore(assignment.max_score)})`}
                        type="number"
                        inputProps={{ min: 0, max: assignment.max_score, step: 0.5 }}
                        value={form.data.score}
                        onChange={(e) => form.setData('score', e.target.value)}
                        error={!!form.errors.score}
                        helperText={form.errors.score}
                        sx={{ width: { sm: 200 } }}
                    />
                    <Stack direction="row" spacing={1}>
                        <Button size="small" variant="outlined" onClick={() => form.setData('score', '0')}>
                            0
                        </Button>
                        <Button size="small" variant="outlined" onClick={() => form.setData('score', String(assignment.max_score / 2))}>
                            ครึ่ง
                        </Button>
                        <Button size="small" variant="outlined" onClick={() => form.setData('score', String(assignment.max_score))}>
                            เต็ม
                        </Button>
                    </Stack>
                </Stack>
                <TextField
                    label="ความเห็นถึงนักเรียน"
                    multiline
                    minRows={3}
                    value={form.data.feedback}
                    onChange={(e) => form.setData('feedback', e.target.value)}
                    error={!!form.errors.feedback}
                    helperText={form.errors.feedback || 'นักเรียนเห็นความเห็นนี้พร้อมคะแนน'}
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="flex-end">
                    {sub?.score !== null && sub?.score !== undefined && (
                        <Button color="warning" disabled={form.processing} onClick={() => save(null, false)}>
                            คืนงานให้แก้ (ลบคะแนน)
                        </Button>
                    )}
                    <Button variant="outlined" disabled={form.processing || form.data.score === ''} onClick={() => save(form.data.score, false)}>
                        บันทึก
                    </Button>
                    <Button variant="contained" disabled={form.processing || form.data.score === ''} onClick={() => save(form.data.score, true)}>
                        {goNext && form.processing ? 'กำลังบันทึก…' : 'บันทึกและไปคนถัดไปที่รอตรวจ'}
                    </Button>
                </Stack>
            </Stack>
        </Paper>
    );
}
