import { useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    ButtonBase,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { enqueueSnackbar } from 'notistack';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import { formatScore } from '@/components/courses/status';

type Status = 'present' | 'late' | 'absent' | 'leave';
type Session = { id: number; date: string; period: string | null };
type Summary = { present: number; late: number; absent: number; leave: number; total: number; percent: number | null; at_risk: boolean };
type StudentRow = { id: number; student_number: string; name: string; marks: Record<string, Status>; summary: Summary };
type Props = {
    course: { id: number; title: string };
    sessions: Session[];
    students: StudentRow[];
    statuses: Record<Status, string>;
    minPercent: number;
};

const ORDER: Status[] = ['present', 'late', 'absent', 'leave'];
const COLORS: Record<Status, { bg: string; fg: string }> = {
    present: { bg: 'success.light', fg: 'success.contrastText' },
    late: { bg: 'warning.light', fg: 'warning.contrastText' },
    absent: { bg: 'error.main', fg: 'error.contrastText' },
    leave: { bg: 'info.light', fg: 'info.contrastText' },
};
const SHORT: Record<Status, string> = { present: 'ม', late: 'ส', absent: 'ข', leave: 'ล' };
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });

/** วันนี้ตามเวลาไทย ในรูป YYYY-MM-DD สำหรับช่อง date */
function todayInBangkok(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
}

export default function Attendance({ course, sessions, students, statuses, minPercent }: Props) {
    const [dialog, setDialog] = useState<Session | 'new' | null>(null);
    // แสดงผลทันทีที่แตะ ไม่ต้องรอเซิร์ฟเวอร์ (props ใหม่จะมาแทนเมื่อบันทึกเสร็จ)
    const [pending, setPending] = useState<Record<string, Status>>({});
    const base = `/courses/${course.id}/attendance`;
    const atRisk = students.filter((s) => s.summary.at_risk).length;

    useEffect(() => setPending({}), [students]);

    const cycle = (student: StudentRow, session: Session) => {
        const key = `${student.id}:${session.id}`;
        const current = pending[key] ?? student.marks[session.id];
        const next = ORDER[(ORDER.indexOf(current ?? 'leave') + 1) % ORDER.length];
        setPending((p) => ({ ...p, [key]: next }));
        router.post(
            `${base}/${session.id}/mark`,
            { student_id: student.id, status: next },
            {
                preserveScroll: true,
                preserveState: true,
                onError: () => {
                    setPending((p) => ({ ...p, [key]: current }));
                    enqueueSnackbar('บันทึกไม่สำเร็จ ลองอีกครั้ง', { variant: 'error' });
                },
            },
        );
    };

    return (
        <AuthLayout mode={1}>
            <Head title={`เช็คชื่อ: ${course.title}`} />
            <Button component={Link} href={`/courses/${course.id}`} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>
                {course.title}
            </Button>
            <PageHeader
                overline="สมุดเช็คชื่อ"
                title={course.title}
                subtitle={`แตะช่องเพื่อเปลี่ยนสถานะ ม → ส → ข → ล  •  มาและสายนับว่าเข้าเรียน ต่ำกว่า ${minPercent}% เสี่ยง มส.`}
                actions={
                    <Button variant="contained" onClick={() => setDialog('new')} sx={{ borderRadius: 2 }}>
                        + เพิ่มคาบเรียน
                    </Button>
                }
            />

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                {ORDER.map((s) => (
                    <Chip key={s} size="small" label={`${SHORT[s]} = ${statuses[s]}`} sx={{ bgcolor: COLORS[s].bg, color: COLORS[s].fg }} />
                ))}
                {atRisk > 0 && <Chip size="small" color="error" variant="outlined" label={`เสี่ยง มส. ${atRisk} คน`} />}
            </Stack>

            {students.length === 0 ? (
                <Alert severity="info">ยังไม่มีนักเรียนลงทะเบียนในรายวิชานี้</Alert>
            ) : sessions.length === 0 ? (
                <Alert severity="info">ยังไม่มีคาบเรียน กด "+ เพิ่มคาบเรียน" เพื่อเริ่มเช็คชื่อ</Alert>
            ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3, maxHeight: '72vh' }}>
                    <Table size="small" stickyHeader>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ position: 'sticky', left: 0, zIndex: 3, bgcolor: 'background.paper', minWidth: 160 }}>นักเรียน</TableCell>
                                {sessions.map((session) => (
                                    <TableCell key={session.id} align="center" sx={{ px: 0.5, minWidth: 52 }}>
                                        <ButtonBase onClick={() => setDialog(session)} sx={{ borderRadius: 1, px: 0.5, flexDirection: 'column' }} aria-label={`ตั้งค่าคาบ ${session.date}`}>
                                            <Typography variant="caption" fontWeight={600}>
                                                {DATE.format(new Date(`${session.date}T12:00:00+07:00`))}
                                            </Typography>
                                            {session.period && (
                                                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.1 }}>
                                                    {session.period}
                                                </Typography>
                                            )}
                                        </ButtonBase>
                                    </TableCell>
                                ))}
                                <TableCell align="center">ม/ส/ข/ล</TableCell>
                                <TableCell align="center">เวลาเรียน</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {students.map((student) => (
                                <TableRow key={student.id} hover>
                                    <TableCell sx={{ position: 'sticky', left: 0, zIndex: 1, bgcolor: 'background.paper' }}>
                                        <Typography variant="body2" fontWeight={500}>
                                            {student.name}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {student.student_number}
                                        </Typography>
                                    </TableCell>
                                    {sessions.map((session) => {
                                        const status = pending[`${student.id}:${session.id}`] ?? student.marks[session.id];
                                        return (
                                            <TableCell key={session.id} align="center" sx={{ px: 0.5 }}>
                                                <ButtonBase
                                                    onClick={() => cycle(student, session)}
                                                    aria-label={`${student.name} ${session.date}: ${status ? statuses[status] : 'ยังไม่บันทึก'}`}
                                                    sx={{
                                                        width: 36,
                                                        height: 36,
                                                        borderRadius: 2,
                                                        fontWeight: 700,
                                                        bgcolor: status ? COLORS[status].bg : 'action.hover',
                                                        color: status ? COLORS[status].fg : 'text.disabled',
                                                    }}
                                                >
                                                    {status ? SHORT[status] : '·'}
                                                </ButtonBase>
                                            </TableCell>
                                        );
                                    })}
                                    <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                                        {student.summary.present}/{student.summary.late}/{student.summary.absent}/{student.summary.leave}
                                    </TableCell>
                                    <TableCell align="center">
                                        {student.summary.percent === null ? (
                                            '-'
                                        ) : (
                                            <Chip
                                                size="small"
                                                color={student.summary.at_risk ? 'error' : 'default'}
                                                label={`${formatScore(student.summary.percent)}%${student.summary.at_risk ? ' มส.?' : ''}`}
                                            />
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {dialog && <SessionDialog base={base} session={dialog === 'new' ? null : dialog} statuses={statuses} onClose={() => setDialog(null)} />}
        </AuthLayout>
    );
}

function SessionDialog({ base, session, statuses, onClose }: { base: string; session: Session | null; statuses: Record<Status, string>; onClose: () => void }) {
    const form = useForm({ date: session?.date ?? todayInBangkok(), period: session?.period ?? '' });
    const opts = { preserveScroll: true, onSuccess: onClose };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (session) form.put(`${base}/${session.id}`, opts);
        else form.post(base, opts);
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs">
            <form onSubmit={submit}>
                <DialogTitle>{session ? 'ตั้งค่าคาบเรียน' : 'เพิ่มคาบเรียน'}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <TextField
                            label="วันที่"
                            type="date"
                            required
                            value={form.data.date}
                            onChange={(e) => form.setData('date', e.target.value)}
                            error={!!form.errors.date}
                            helperText={form.errors.date}
                            InputLabelProps={{ shrink: true }}
                        />
                        <TextField
                            label="คาบ (ไม่บังคับ)"
                            placeholder="เช่น คาบ 1-2"
                            value={form.data.period}
                            onChange={(e) => form.setData('period', e.target.value)}
                            error={!!form.errors.period}
                            helperText={form.errors.period || (session ? '' : 'นักเรียนทุกคนจะเป็น "มา" ไว้ก่อน')}
                        />
                        {session && (
                            <Box>
                                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                                    ตั้งทั้งห้องในคาบนี้
                                </Typography>
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    {(Object.keys(statuses) as Status[]).map((s) => (
                                        <Button key={s} size="small" variant="outlined" onClick={() => router.post(`${base}/${session.id}/mark`, { status: s }, opts)}>
                                            {statuses[s]}ทั้งหมด
                                        </Button>
                                    ))}
                                </Stack>
                            </Box>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    {session && (
                        <Button
                            color="error"
                            sx={{ mr: 'auto' }}
                            onClick={() => window.confirm('ลบคาบนี้และการเช็คชื่อของคาบนี้ทั้งหมด?') && router.delete(`${base}/${session.id}`, opts)}
                        >
                            ลบคาบ
                        </Button>
                    )}
                    <Button onClick={onClose}>ยกเลิก</Button>
                    <Button type="submit" variant="contained" disabled={form.processing}>
                        บันทึก
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}
