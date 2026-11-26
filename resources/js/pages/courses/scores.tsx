import PageHeader from '@/components/courses/PageHeader';
import { formatScore } from '@/components/courses/status';
import AuthLayout from '@/layouts/AuthLayout';
import { Head, Link } from '@inertiajs/react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DownloadIcon from '@mui/icons-material/Download';
import {
    Alert,
    Box,
    Button,
    Chip,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from '@mui/material';

type Exam = { id: string; title: string; max_score: number; pass_score: number | null };
type Cell = { score: number | null; passed: boolean | null; attempts: number; status: string } | null;
type Student = { id: number; student_number: string; name: string; classroom: string | null; scores: Record<string, Cell>; total: number };
type Props = {
    course: { id: number; title: string; subject_code: string; term: string };
    exams: Exam[];
    students: Student[];
    totalMax: number;
};

function ScoreCell({ cell, exam }: { cell: Cell; exam: Exam }) {
    if (!cell) return <Typography color="text.disabled">-</Typography>;
    if (cell.score === null) {
        const label = cell.status === 'finished' ? 'รอตรวจ' : cell.status === 'banned' ? 'ถูกระงับ' : 'กำลังสอบ';
        return <Chip size="small" label={label} variant="outlined" />;
    }

    return (
        <Tooltip title={cell.attempts > 1 ? `สอบ ${cell.attempts} รอบ ใช้คะแนนที่นับจริง` : ''}>
            <Box component="span" sx={{ fontWeight: 600, color: cell.passed === false ? 'error.main' : 'text.primary' }}>
                {formatScore(cell.score)}
                {cell.attempts > 1 && (
                    <Typography component="span" variant="caption" color="warning.main">
                        {' '}
                        (แก้)
                    </Typography>
                )}
                {exam.pass_score !== null && cell.passed === false && (
                    <Typography component="span" variant="caption" color="error.main">
                        {' '}
                        ไม่ผ่าน
                    </Typography>
                )}
            </Box>
        </Tooltip>
    );
}

export default function CourseScores({ course, exams, students, totalMax }: Props) {
    const base = `/courses/${course.id}`;

    return (
        <AuthLayout mode={1}>
            <Head title={`สรุปคะแนนสอบ ${course.title}`} />
            <PageHeader
                overline={`${course.subject_code} • ภาคเรียนที่ ${course.term}`}
                title={`สรุปคะแนนสอบ: ${course.title}`}
                subtitle="คะแนนที่นับจริงของข้อสอบทุกชุดในรายวิชา ข้อสอบที่มีสอบแก้คิดคะแนนสอบแก้ได้ไม่เกินเกณฑ์ผ่าน"
                actions={
                    <>
                        <Button component={Link} href={base} variant="outlined" startIcon={<ArrowBackIcon />} sx={{ borderRadius: 2 }}>
                            กลับรายวิชา
                        </Button>
                        {/* ไฟล์ดาวน์โหลด ใช้ <a> ไม่ใช่ Inertia Link */}
                        <Button
                            component="a"
                            href={`${base}/scores/export`}
                            variant="contained"
                            startIcon={<DownloadIcon />}
                            sx={{ borderRadius: 2 }}
                            disabled={!students.length || !exams.length}
                        >
                            ดาวน์โหลด Excel
                        </Button>
                    </>
                }
            />

            {exams.length === 0 ? (
                <Alert severity="info">ยังไม่มีข้อสอบในรายวิชานี้</Alert>
            ) : students.length === 0 ? (
                <Alert severity="info">ยังไม่มีนักเรียนในรายวิชานี้</Alert>
            ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3, maxHeight: '75vh' }}>
                    <Table size="small" stickyHeader>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ minWidth: 110 }}>เลขประจำตัว</TableCell>
                                <TableCell sx={{ minWidth: 180 }}>ชื่อ-นามสกุล</TableCell>
                                <TableCell>ชั้น/ห้อง</TableCell>
                                {exams.map((e) => (
                                    <TableCell key={e.id} align="center" sx={{ minWidth: 110 }}>
                                        <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                                            {e.title}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            เต็ม {formatScore(e.max_score)}
                                            {e.pass_score !== null && ` • ผ่าน ${formatScore(e.pass_score)}`}
                                        </Typography>
                                    </TableCell>
                                ))}
                                <TableCell align="center" sx={{ minWidth: 90 }}>
                                    <Typography variant="body2" fontWeight={700}>
                                        รวม
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        เต็ม {formatScore(totalMax)}
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {students.map((s) => (
                                <TableRow key={s.id} hover>
                                    <TableCell>{s.student_number}</TableCell>
                                    <TableCell>{s.name}</TableCell>
                                    <TableCell>{s.classroom ?? '-'}</TableCell>
                                    {exams.map((e) => (
                                        <TableCell key={e.id} align="center">
                                            <ScoreCell cell={s.scores[e.id] ?? null} exam={e} />
                                        </TableCell>
                                    ))}
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>
                                        {formatScore(s.total)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </AuthLayout>
    );
}
