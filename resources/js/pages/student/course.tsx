import PageHeader from '@/components/courses/PageHeader';
import RichText from '@/components/courses/RichText';
import InAppBrowserGuard from '@/components/exams/InAppBrowserGuard';
import ExamCard, { type StudentExam } from '@/components/student/ExamCard';
import AuthLayout from '@/layouts/AuthLayout';
import { useInAppBrowser } from '@/lib/inAppBrowser';
import { Head, Link } from '@inertiajs/react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { Alert, Button, Stack, Typography } from '@mui/material';

type Props = {
    course: {
        id: number;
        title: string;
        description: string | null;
        subject_code: string;
        subject_name: string;
        term: string;
        teacher: string;
        archived: boolean;
    };
    exams: StudentExam[];
};

const PENDING: StudentExam['status'][] = ['not_started', 'started', 'paused', 'retake'];

export default function StudentCourse({ course, exams }: Props) {
    const inAppBrowser = useInAppBrowser();
    const pending = exams.filter((e) => PENDING.includes(e.status));
    const done = exams.filter((e) => !PENDING.includes(e.status));

    return (
        <AuthLayout>
            <Head title={course.title} />
            <PageHeader
                overline={`${course.subject_code} • ภาคเรียนที่ ${course.term}`}
                title={course.title}
                subtitle={`ผู้สอน: ${course.teacher}`}
                actions={
                    <Button component={Link} href="/student" variant="outlined" startIcon={<ArrowBackIcon />} sx={{ borderRadius: 2 }}>
                        หน้าหลัก
                    </Button>
                }
            />

            {course.archived && (
                <Alert severity="info" sx={{ mb: 2 }}>
                    รายวิชานี้จบภาคเรียนแล้ว ดูผลสอบย้อนหลังได้
                </Alert>
            )}

            {course.description && (
                <Typography component="div" color="text.secondary" sx={{ mb: 2 }}>
                    <RichText text={course.description} />
                </Typography>
            )}

            {exams.length === 0 && <Alert severity="info">อาจารย์ยังไม่ได้เพิ่มข้อสอบในรายวิชานี้</Alert>}

            {pending.length > 0 && (
                <>
                    <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
                        ข้อสอบที่ยังไม่ได้สอบ ({pending.length})
                    </Typography>
                    <Stack spacing={1.5} sx={{ mb: 4 }}>
                        {pending.map((exam) => (
                            <ExamCard key={exam.id} exam={exam} showSubject={false} />
                        ))}
                    </Stack>
                </>
            )}

            {done.length > 0 && (
                <>
                    <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
                        สอบแล้ว ({done.length})
                    </Typography>
                    <Stack spacing={1.5}>
                        {done.map((exam) => (
                            <ExamCard key={exam.id} exam={exam} showSubject={false} />
                        ))}
                    </Stack>
                </>
            )}

            <InAppBrowserGuard kind={inAppBrowser} />
        </AuthLayout>
    );
}
