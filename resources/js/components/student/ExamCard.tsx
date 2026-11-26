import { Link } from '@inertiajs/react';
import QuizOutlinedIcon from '@mui/icons-material/QuizOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import { Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';

// ข้อมูลจาก App\Services\StudentExamCards
export type StudentExam = {
    id: string;
    title: string;
    description?: string | null;
    questions_count: number;
    time_limit_minutes: number;
    // retake = ส่งแล้วแต่ไม่ผ่าน และอาจารย์เปิดสอบแก้อยู่
    status: 'not_started' | 'started' | 'paused' | 'finished' | 'banned' | 'retake';
    closed: boolean;
    score: number | null;
    passed: boolean | null;
    pass_score: number | null;
    subject: { code: string; course_id: number } | null;
};

const STATUS: Record<StudentExam['status'], { label: string; color: 'default' | 'info' | 'warning' | 'success' | 'error' }> = {
    not_started: { label: 'ยังไม่ได้สอบ', color: 'default' },
    started: { label: 'กำลังสอบ', color: 'info' },
    paused: { label: 'ถูกพัก รออาจารย์', color: 'warning' },
    finished: { label: 'สอบแล้ว', color: 'success' },
    banned: { label: 'ถูกระงับ', color: 'error' },
    retake: { label: 'ไม่ผ่าน — สอบแก้ได้', color: 'warning' },
};

export default function ExamCard({ exam, showSubject = true }: { exam: StudentExam; showSubject?: boolean }) {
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
                    <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                        {showSubject && exam.subject && (
                            <Typography variant="body2" color="primary" fontWeight={600}>
                                {exam.subject.code}
                            </Typography>
                        )}
                        <Typography fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                            {exam.title}
                        </Typography>
                    </Stack>
                    <Chip size="small" label={exam.closed ? 'ปิดแล้ว' : status.label} color={exam.closed ? 'default' : status.color} />
                </Stack>
                {exam.description && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {exam.description}
                    </Typography>
                )}
                <Stack direction="row" spacing={2} sx={{ mt: 1.5, color: 'text.secondary' }} flexWrap="wrap" useFlexGap alignItems="center">
                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <QuizOutlinedIcon fontSize="small" />
                        <Typography variant="body2">{exam.questions_count} ข้อ</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <TimerOutlinedIcon fontSize="small" />
                        <Typography variant="body2">{exam.time_limit_minutes} นาที</Typography>
                    </Stack>
                    {exam.score !== null && (
                        <Typography variant="body2" fontWeight={700} color={exam.passed === false ? 'warning.main' : 'success.main'}>
                            ได้ {exam.score} คะแนน
                            {exam.passed !== null && (exam.passed ? ' (ผ่าน)' : ' (ยังไม่ผ่าน)')}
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
