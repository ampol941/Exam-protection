import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import { Head, Link, useForm } from '@inertiajs/react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AuthLayout from '@/layouts/AuthLayout';
import RichText from '@/components/courses/RichText';
import FileField, { FileList, tooLarge, type FileInfo } from '@/components/courses/FileField';
import InAppBrowserGuard from '@/components/exams/InAppBrowserGuard';
import { useInAppBrowser } from '@/lib/inAppBrowser';
import { formatDateTime, formatDue, formatScore } from '@/components/courses/status';

type Props = {
    course: { id: number; title: string; archived: boolean };
    assignment: { id: number; title: string; instructions: string | null; max_score: number; due_at: string | null; allow_late: boolean; attachments: FileInfo[] };
    submission: {
        content: string | null;
        submitted_at: string | null;
        late: boolean;
        graded: boolean;
        score: number | null;
        feedback: string | null;
        attachments: FileInfo[];
    } | null;
    canSubmit: boolean;
    maxFiles: number;
};

export default function StudentAssignment({ course, assignment, submission, canSubmit, maxFiles }: Props) {
    const inAppBrowser = useInAppBrowser();
    const submitted = !!submission?.submitted_at;
    const pastDue = assignment.due_at !== null && new Date(assignment.due_at) < new Date();
    const form = useForm({ content: submission?.content ?? '', files: [] as File[], remove_attachment_ids: [] as number[] });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(`/student/courses/${course.id}/assignments/${assignment.id}`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => form.setData((d) => ({ ...d, files: [], remove_attachment_ids: [] })),
        });
    };

    return (
        <AuthLayout>
            <Head title={assignment.title} />
            <Button component={Link} href={`/student/courses/${course.id}`} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>
                {course.title}
            </Button>
            <Typography variant="h5" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                {assignment.title}
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1, mb: 2 }}>
                <Chip size="small" label={`คะแนนเต็ม ${formatScore(assignment.max_score)}`} />
                <Chip size="small" color={pastDue ? 'error' : 'default'} label={formatDue(assignment.due_at)} />
                {!assignment.allow_late && assignment.due_at && <Chip size="small" variant="outlined" label="ไม่รับงานส่งช้า" />}
            </Stack>

            {(assignment.instructions || assignment.attachments.length > 0) && (
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, mb: 3, borderRadius: 3 }}>
                    {assignment.instructions && <RichText text={assignment.instructions} />}
                    {assignment.attachments.length > 0 && (
                        <Box sx={{ mt: assignment.instructions ? 2 : 0 }}>
                            <FileList files={assignment.attachments} />
                        </Box>
                    )}
                </Paper>
            )}

            {submission?.graded && (
                <Alert severity="success" sx={{ mb: 3 }}>
                    <Typography fontWeight={700}>
                        ได้ {formatScore(submission.score)} / {formatScore(assignment.max_score)} คะแนน
                    </Typography>
                    {submission.feedback && <Typography sx={{ whiteSpace: 'pre-wrap', mt: 0.5 }}>ความเห็นจากครู: {submission.feedback}</Typography>}
                </Alert>
            )}

            <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }} spacing={1}>
                    <Typography fontWeight={700}>งานของฉัน</Typography>
                    {submitted ? (
                        <Stack direction="row" spacing={1}>
                            <Chip size="small" color="success" label={`ส่งแล้ว ${formatDateTime(submission?.submitted_at)}`} />
                            {submission?.late && <Chip size="small" color="warning" label="ส่งช้า" />}
                        </Stack>
                    ) : (
                        <Chip size="small" label="ยังไม่ส่ง" />
                    )}
                </Stack>

                {canSubmit ? (
                    <form onSubmit={submit}>
                        <Stack spacing={2.5}>
                            {submitted && <Alert severity="info">แก้ไขและส่งใหม่ได้จนกว่าครูจะตรวจ การส่งใหม่จะแทนที่งานเดิม</Alert>}
                            {pastDue && <Alert severity="warning">เลยกำหนดส่งแล้ว งานที่ส่งตอนนี้จะถูกทำเครื่องหมายว่าส่งช้า</Alert>}
                            <TextField
                                label="คำตอบ / ข้อความถึงครู"
                                multiline
                                minRows={5}
                                value={form.data.content}
                                onChange={(e) => form.setData('content', e.target.value)}
                                error={!!form.errors.content}
                                helperText={form.errors.content || 'พิมพ์คำตอบ หรือแนบไฟล์ อย่างน้อยหนึ่งอย่าง'}
                            />
                            <FileField
                                label="ไฟล์งาน"
                                existing={submission?.attachments ?? []}
                                removeIds={form.data.remove_attachment_ids}
                                onRemoveIdsChange={(ids) => form.setData('remove_attachment_ids', ids)}
                                files={form.data.files}
                                onFilesChange={(files) => form.setData('files', files)}
                                maxFiles={maxFiles}
                                errors={form.errors as Record<string, string>}
                            />
                            {form.progress && <LinearProgress variant="determinate" value={form.progress.percentage ?? 0} />}
                            <Button type="submit" variant="contained" size="large" disabled={form.processing || tooLarge(form.data.files)} sx={{ borderRadius: 2, fontWeight: 600 }}>
                                {submitted ? 'ส่งงานใหม่' : 'ส่งงาน'}
                            </Button>
                        </Stack>
                    </form>
                ) : (
                    <Stack spacing={2}>
                        {!submission?.graded && (
                            <Alert severity="warning">{course.archived ? 'รายวิชานี้จบภาคเรียนแล้ว ส่งงานไม่ได้' : 'เลยกำหนดส่งแล้ว งานนี้ไม่รับงานส่งช้า'}</Alert>
                        )}
                        {submission?.content && (
                            <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
                                <RichText text={submission.content} />
                            </Box>
                        )}
                        {submission && submission.attachments.length > 0 && <FileList files={submission.attachments} />}
                        {!submitted && <Typography color="text.secondary">ไม่ได้ส่งงานนี้</Typography>}
                    </Stack>
                )}
            </Paper>
            <InAppBrowserGuard kind={inAppBrowser} />
        </AuthLayout>
    );
}
