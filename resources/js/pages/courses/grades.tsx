import { useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    MenuItem,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { enqueueSnackbar } from 'notistack';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import { formatScore } from '@/components/courses/status';

type Column = { id: number; source_type: 'assignment' | 'exam' | 'manual'; source_id: string | null; title: string; category: string; max_score: number; points: number };
type Summary = { total: number; points: number; percent: number; grade: string; computed_grade: string; override: string | null };
type Attendance = { total: number; percent: number | null; at_risk: boolean };
type StudentRow = { id: number; student_number: string; name: string; classroom: string | null; scores: Record<string, number>; summary: Summary; attendance: Attendance };
type Props = {
    course: { id: number; title: string; subject_code: string; term: string; released: boolean };
    columns: Column[];
    students: StudentRow[];
    categories: Record<string, string>;
    overrideGrades: Record<string, string>;
    scale: [number, string][];
    minPercent: number;
};

const SOURCE_LABEL: Record<Column['source_type'], string> = { assignment: 'งาน', exam: 'ข้อสอบ', manual: 'กรอกเอง' };
const stickyCell = { position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 2 } as const;

export default function Gradebook({ course, columns, students, categories, overrideGrades, scale, minPercent }: Props) {
    const [editing, setEditing] = useState<Column | 'new' | null>(null);
    const [releaseOpen, setReleaseOpen] = useState(false);
    const base = `/courses/${course.id}`;
    const totalPoints = columns.reduce((sum, c) => sum + c.points, 0);
    const byCategory = Object.entries(categories)
        .map(([key, label]) => ({ label, points: columns.filter((c) => c.category === key).reduce((s, c) => s + c.points, 0) }))
        .filter((c) => c.points > 0);

    return (
        <AuthLayout mode={1}>
            <Head title={`สมุดคะแนน: ${course.title}`} />
            <Button component={Link} href={base} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>
                {course.title}
            </Button>
            <PageHeader
                overline={`${course.subject_code} • ภาคเรียนที่ ${course.term}`}
                title="สมุดคะแนน"
                subtitle="งานและข้อสอบในรายวิชาเพิ่มเป็นคอลัมน์ให้อัตโนมัติ กดไอคอนดินสอที่หัวคอลัมน์เพื่อตั้งน้ำหนักและหมวด"
                actions={
                    <>
                        <Button variant="outlined" onClick={() => setEditing('new')} sx={{ borderRadius: 2 }}>
                            + ช่องคะแนน
                        </Button>
                        {/* ดาวน์โหลดไฟล์: ใช้ <a> โหลดตรง ไม่ผ่าน Inertia */}
                        <Button component="a" href={`${base}/grades/export`} variant="outlined" startIcon={<FileDownloadOutlinedIcon />} sx={{ borderRadius: 2 }}>
                            Excel
                        </Button>
                        <Button
                            variant={course.released ? 'outlined' : 'contained'}
                            color={course.released ? 'warning' : 'primary'}
                            startIcon={course.released ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                            onClick={() => setReleaseOpen(true)}
                            sx={{ borderRadius: 2 }}
                        >
                            {course.released ? 'ซ่อนเกรดจากนักเรียน' : 'เผยแพร่เกรด'}
                        </Button>
                    </>
                }
            />

            <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 3 }}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between">
                    <Box>
                        <Typography fontWeight={600}>น้ำหนักรวม {formatScore(totalPoints)} คะแนน</Typography>
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                            {byCategory.map((c) => (
                                <Chip key={c.label} size="small" label={`${c.label} ${formatScore(c.points)}`} />
                            ))}
                        </Stack>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>
                        เกรดคิดจากร้อยละของคะแนนรวมเทียบกับน้ำหนักรวม:{' '}
                        {scale.map(([min, grade]) => `${grade} (${min}+)`).join(' • ')}
                        {totalPoints !== 100 && ' — ตั้งน้ำหนักรวมเป็น 100 จะอ่านง่ายที่สุด'}
                    </Typography>
                </Stack>
            </Paper>

            {course.released && (
                <Alert severity="success" sx={{ mb: 2 }}>
                    นักเรียนเห็นคะแนนรวมและเกรดแล้ว ถ้าแก้คะแนน นักเรียนจะเห็นค่าใหม่ทันที
                </Alert>
            )}

            {students.length === 0 ? (
                <Alert severity="info">ยังไม่มีนักเรียนลงทะเบียนในรายวิชานี้</Alert>
            ) : columns.length === 0 ? (
                <Alert severity="info">ยังไม่มีคอลัมน์คะแนน เพิ่มงานหรือข้อสอบในรายวิชา หรือกด "+ ช่องคะแนน" เพื่อกรอกคะแนนเอง</Alert>
            ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3, maxHeight: '70vh' }}>
                    <Table size="small" stickyHeader>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ ...stickyCell, zIndex: 3, minWidth: 180 }}>นักเรียน</TableCell>
                                <TableCell align="center" sx={{ minWidth: 90 }}>
                                    <Tooltip title={`มาและสายนับว่าเข้าเรียน ต่ำกว่า ${minPercent}% เสี่ยง มส.`}>
                                        <span>เวลาเรียน</span>
                                    </Tooltip>
                                </TableCell>
                                {columns.map((c) => (
                                    <TableCell key={c.id} align="center" sx={{ minWidth: 110, verticalAlign: 'top' }}>
                                        <Stack alignItems="center" spacing={0.25}>
                                            <Typography variant="body2" fontWeight={600} sx={{ lineHeight: 1.3 }}>
                                                {c.title}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {SOURCE_LABEL[c.source_type]} • {categories[c.category] ?? c.category}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                เต็ม {formatScore(c.max_score)} → {formatScore(c.points)}
                                            </Typography>
                                            <IconButton size="small" onClick={() => setEditing(c)} aria-label={`ตั้งค่า ${c.title}`}>
                                                <EditOutlinedIcon fontSize="inherit" />
                                            </IconButton>
                                        </Stack>
                                    </TableCell>
                                ))}
                                <TableCell align="center" sx={{ minWidth: 90 }}>
                                    รวม ({formatScore(totalPoints)})
                                </TableCell>
                                <TableCell align="center">ร้อยละ</TableCell>
                                <TableCell align="center" sx={{ minWidth: 130 }}>
                                    เกรด
                                </TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {students.map((s) => (
                                <TableRow key={s.id} hover>
                                    <TableCell sx={stickyCell}>
                                        <Typography variant="body2" fontWeight={500}>
                                            {s.name}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {s.student_number}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        {s.attendance.percent === null ? (
                                            '-'
                                        ) : (
                                            <Chip
                                                size="small"
                                                color={s.attendance.at_risk ? 'error' : 'default'}
                                                label={`${formatScore(s.attendance.percent)}%${s.attendance.at_risk ? ' มส.?' : ''}`}
                                            />
                                        )}
                                    </TableCell>
                                    {columns.map((c) => (
                                        <TableCell key={c.id} align="center">
                                            {c.source_type === 'manual' ? (
                                                <ScoreCell courseId={course.id} column={c} studentId={s.id} value={s.scores[c.id]} />
                                            ) : (
                                                formatScore(s.scores[c.id])
                                            )}
                                        </TableCell>
                                    ))}
                                    <TableCell align="center">{formatScore(s.summary.total)}</TableCell>
                                    <TableCell align="center">{formatScore(s.summary.percent)}</TableCell>
                                    <TableCell align="center">
                                        <TextField
                                            select
                                            size="small"
                                            variant="standard"
                                            value={s.summary.override ?? ''}
                                            onChange={(e) =>
                                                router.post(
                                                    `${base}/grades/overrides`,
                                                    { student_id: s.id, grade: e.target.value || null },
                                                    { preserveScroll: true, preserveState: true },
                                                )
                                            }
                                            sx={{ minWidth: 110 }}
                                            SelectProps={{ displayEmpty: true }}
                                        >
                                            <MenuItem value="">
                                                <b>{s.summary.computed_grade}</b>&nbsp;(ตามคะแนน)
                                            </MenuItem>
                                            {Object.entries(overrideGrades).map(([value, label]) => (
                                                <MenuItem key={value} value={value}>
                                                    {label}
                                                </MenuItem>
                                            ))}
                                        </TextField>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {editing && <ColumnDialog courseId={course.id} column={editing === 'new' ? null : editing} categories={categories} onClose={() => setEditing(null)} />}

            <Dialog open={releaseOpen} onClose={() => setReleaseOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle>{course.released ? 'ซ่อนเกรดจากนักเรียน' : 'เผยแพร่เกรด'}</DialogTitle>
                <DialogContent>
                    <Typography>
                        {course.released
                            ? 'นักเรียนจะไม่เห็นคะแนนรวมและเกรด แต่ยังเห็นคะแนนรายงานที่ตรวจแล้ว'
                            : 'นักเรียนจะเห็นคะแนนรวม ร้อยละ และเกรดของตัวเองในหน้า "คะแนนของฉัน" ตรวจให้ครบก่อนเผยแพร่'}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setReleaseOpen(false)}>ยกเลิก</Button>
                    <Button
                        variant="contained"
                        onClick={() =>
                            router.post(`${base}/grades/release`, { released: !course.released }, { preserveScroll: true, onFinish: () => setReleaseOpen(false) })
                        }
                    >
                        ยืนยัน
                    </Button>
                </DialogActions>
            </Dialog>
        </AuthLayout>
    );
}

/**
 * ช่องกรอกคะแนนของคอลัมน์ที่ครูเพิ่มเอง บันทึกเมื่อออกจากช่องหรือกด Enter
 */
function ScoreCell({ courseId, column, studentId, value }: { courseId: number; column: Column; studentId: number; value: number | undefined }) {
    const initial = value === undefined ? '' : String(value);
    const [text, setText] = useState(initial);
    const [error, setError] = useState(false);

    useEffect(() => setText(initial), [initial]);

    const save = () => {
        if (text === initial) return;
        const score = text === '' ? null : Number(text);
        if (score !== null && (Number.isNaN(score) || score < 0 || score > column.max_score)) {
            setError(true);
            enqueueSnackbar(`คะแนนต้องอยู่ระหว่าง 0 ถึง ${formatScore(column.max_score)}`, { variant: 'error' });
            return;
        }
        setError(false);
        router.post(
            `/courses/${courseId}/grades/scores`,
            { grade_item_id: column.id, student_id: studentId, score },
            {
                preserveScroll: true,
                preserveState: true,
                onError: (errors) => {
                    setError(true);
                    enqueueSnackbar(Object.values(errors)[0] ?? 'บันทึกคะแนนไม่สำเร็จ', { variant: 'error' });
                },
            },
        );
    };

    return (
        <TextField
            size="small"
            type="number"
            value={text}
            error={error}
            onChange={(e) => setText(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            inputProps={{ min: 0, max: column.max_score, step: 0.5, style: { textAlign: 'center', padding: '4px 6px' }, 'aria-label': column.title }}
            sx={{ width: 80 }}
        />
    );
}

function ColumnDialog({ courseId, column, categories, onClose }: { courseId: number; column: Column | null; categories: Record<string, string>; onClose: () => void }) {
    const manual = column === null || column.source_type === 'manual';
    const form = useForm({
        title: column?.title ?? '',
        max_score: column ? String(column.max_score) : '10',
        category: column?.category ?? 'collect',
        points: column ? String(column.points) : '10',
    });
    const url = column ? `/courses/${courseId}/grades/items/${column.id}` : `/courses/${courseId}/grades/items`;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onClose };
        if (column) form.put(url, opts);
        else form.post(url, opts);
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs">
            <form onSubmit={submit}>
                <DialogTitle>{column ? 'ตั้งค่าช่องคะแนน' : 'เพิ่มช่องคะแนน'}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        {manual ? (
                            <>
                                <TextField
                                    label="ชื่อช่อง"
                                    placeholder="เช่น จิตพิสัย, สอบปฏิบัติ"
                                    required
                                    autoFocus
                                    value={form.data.title}
                                    onChange={(e) => form.setData('title', e.target.value)}
                                    error={!!form.errors.title}
                                    helperText={form.errors.title}
                                />
                                <TextField
                                    label="คะแนนเต็ม"
                                    type="number"
                                    required
                                    inputProps={{ min: 0.5, step: 0.5 }}
                                    value={form.data.max_score}
                                    onChange={(e) => form.setData('max_score', e.target.value)}
                                    error={!!form.errors.max_score}
                                    helperText={form.errors.max_score}
                                />
                            </>
                        ) : (
                            <Typography>
                                {column.title} (คะแนนเต็ม {formatScore(column.max_score)} ตามต้นทาง)
                            </Typography>
                        )}
                        <TextField select label="หมวด" value={form.data.category} onChange={(e) => form.setData('category', e.target.value)}>
                            {Object.entries(categories).map(([key, label]) => (
                                <MenuItem key={key} value={key}>
                                    {label}
                                </MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            label="น้ำหนักในคะแนนรวม"
                            type="number"
                            required
                            inputProps={{ min: 0, step: 0.5 }}
                            value={form.data.points}
                            onChange={(e) => form.setData('points', e.target.value)}
                            error={!!form.errors.points}
                            helperText={form.errors.points || 'เช่น งานเต็ม 20 แต่คิดเป็น 10 คะแนนในคะแนนรวม ให้ใส่ 10 ใส่ 0 ถ้าไม่นับคะแนน'}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    {column && manual && (
                        <Tooltip title="ลบช่องนี้และคะแนนที่กรอกไว้">
                            <Button color="error" sx={{ mr: 'auto' }} onClick={() =>
                                    window.confirm(`ลบช่อง "${column.title}" และคะแนนที่กรอกไว้ทั้งหมด?`) &&
                                    router.delete(`/courses/${courseId}/grades/items/${column.id}`, { preserveScroll: true, onSuccess: onClose })
                                }>
                                ลบช่อง
                            </Button>
                        </Tooltip>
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
