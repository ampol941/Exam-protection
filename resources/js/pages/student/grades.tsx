import { Alert, Box, Button, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { Head, Link } from '@inertiajs/react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import { formatScore } from '@/components/courses/status';
import type { CourseHeader } from './course';

type Column = { id: number; title: string; type: 'assignment' | 'exam' | 'manual'; category: string; max_score: number; points: number; score: number | null; hidden: boolean };
type Props = {
    course: CourseHeader;
    columns: Column[];
    summary: { total: number; points: number; percent: number; grade: string } | null;
};

const TYPE: Record<Column['type'], string> = { assignment: 'งาน', exam: 'ข้อสอบ', manual: 'คะแนน' };

export default function StudentGrades({ course, columns, summary }: Props) {
    return (
        <AuthLayout>
            <Head title={`คะแนน: ${course.title}`} />
            <Button component={Link} href={`/student/courses/${course.id}`} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>
                {course.title}
            </Button>
            <PageHeader overline={`${course.subject_code} • ภาคเรียนที่ ${course.term}`} title="คะแนนของฉัน" />

            {summary ? (
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, mb: 3, borderRadius: 3 }}>
                    <Stack direction="row" justifyContent="space-around" textAlign="center" spacing={2}>
                        <Box>
                            <Typography variant="h4" fontWeight={700} color="primary">
                                {summary.grade}
                            </Typography>
                            <Typography color="text.secondary">เกรด</Typography>
                        </Box>
                        <Box>
                            <Typography variant="h4" fontWeight={700}>
                                {formatScore(summary.total)}
                            </Typography>
                            <Typography color="text.secondary">จาก {formatScore(summary.points)} คะแนน</Typography>
                        </Box>
                        <Box>
                            <Typography variant="h4" fontWeight={700}>
                                {formatScore(summary.percent)}%
                            </Typography>
                            <Typography color="text.secondary">ร้อยละ</Typography>
                        </Box>
                    </Stack>
                </Paper>
            ) : (
                <Alert severity="info" sx={{ mb: 3 }}>
                    คะแนนรวมและเกรดจะแสดงเมื่อครูเผยแพร่ ด้านล่างคือคะแนนแต่ละรายการที่ตรวจแล้ว
                </Alert>
            )}

            {columns.length === 0 ? (
                <Alert severity="info">ยังไม่มีรายการคะแนนในรายวิชานี้</Alert>
            ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>รายการ</TableCell>
                                <TableCell align="right">คะแนน</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {columns.map((c) => (
                                <TableRow key={c.id}>
                                    <TableCell>
                                        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                                            {c.title}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {TYPE[c.type]} • {c.category}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                                        {c.score !== null ? (
                                            <b>
                                                {formatScore(c.score)} / {formatScore(c.max_score)}
                                            </b>
                                        ) : (
                                            <Typography variant="body2" color="text.secondary">
                                                {c.hidden ? 'รอครูเผยแพร่ผล' : 'ยังไม่มีคะแนน'}
                                            </Typography>
                                        )}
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
