import { useState } from 'react';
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
    FormControlLabel,
    IconButton,
    LinearProgress,
    MenuItem,
    Paper,
    Stack,
    Switch,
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
import { Head, Link, router, useForm } from '@inertiajs/react';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import QuizOutlinedIcon from '@mui/icons-material/QuizOutlined';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import OndemandVideoOutlinedIcon from '@mui/icons-material/OndemandVideoOutlined';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import { COURSE_STATUS, formatDue, formatScore, type CourseStatus } from '@/components/courses/status';
import FileField, { tooLarge, type FileInfo } from '@/components/courses/FileField';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import GradingOutlinedIcon from '@mui/icons-material/GradingOutlined';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import AnnouncementList, { type Announcement } from '@/components/courses/Announcements';

type AssignmentInfo = {
    id: number;
    title: string;
    instructions: string | null;
    max_score: number;
    due_at: string | null;
    due_at_input: string | null;
    allow_late: boolean;
    attachments: FileInfo[];
    submitted_count: number;
    ungraded_count: number;
};
type Item = {
    id: number;
    type: 'lesson' | 'exam' | 'assignment';
    title: string;
    is_published: boolean;
    lesson?: { id: number; content: string | null; video_url: string | null; attachments: FileInfo[] };
    exam?: { id: string; form_id: string; questions_count: number; finished_count: number };
    assignment?: AssignmentInfo;
};
type Section = { id: number; title: string; description: string | null; items: Item[] };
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
    sections: Section[];
    students: Student[];
    totalItems: number;
    announcements: Announcement[];
    counts: { attendance_sessions: number; threads: number };
    forms: { id: string; title: string; exam_id: string }[];
};

const MAX_FILES = 10;

export default function CourseShow({ course, sections, students, totalItems, announcements, counts, forms }: Props) {
    const [announcementDialog, setAnnouncementDialog] = useState<{ announcement?: Announcement } | null>(null);
    const [tab, setTab] = useState(0);
    const [lessonDialog, setLessonDialog] = useState<{ sectionId: number; item?: Item } | null>(null);
    const [examDialog, setExamDialog] = useState<number | null>(null);
    const [assignmentDialog, setAssignmentDialog] = useState<{ sectionId: number; item?: Item } | null>(null);
    const [sectionDialog, setSectionDialog] = useState<{ section?: Section } | null>(null);
    const [confirm, setConfirm] = useState<{ title: string; text: string; action: () => void } | null>(null);
    const status = COURSE_STATUS[course.status];
    const base = `/courses/${course.id}`;
    const opts = { preserveScroll: true };

    return (
        <AuthLayout mode={1}>
            <Head title={course.title} />
            <PageHeader
                overline={`${course.subject.code} • ภาคเรียนที่ ${course.term}`}
                title={course.title}
                subtitle={course.classrooms.length ? `ชั้นเรียน: ${course.classrooms.join(', ')}` : 'ยังไม่ได้มอบให้ชั้นเรียน นักเรียนจะยังไม่เห็นรายวิชานี้'}
                actions={
                    <>
                        <Chip label={status.label} color={status.color} sx={{ alignSelf: 'center' }} />
                        <Button component={Link} href={`${base}/grades`} variant="contained" startIcon={<TableChartOutlinedIcon />} sx={{ borderRadius: 2 }}>
                            สมุดคะแนน
                        </Button>
                        <Button component={Link} href={`${base}/attendance`} variant="outlined" startIcon={<EventAvailableOutlinedIcon />} sx={{ borderRadius: 2 }}>
                            เช็คชื่อ
                        </Button>
                        <Button component={Link} href={`/discuss/${course.id}`} variant="outlined" startIcon={<ForumOutlinedIcon />} sx={{ borderRadius: 2 }}>
                            กระดานถามตอบ{counts.threads ? ` (${counts.threads})` : ''}
                        </Button>
                        <Button component={Link} href={`${base}/edit`} variant="outlined" startIcon={<SettingsOutlinedIcon />} sx={{ borderRadius: 2 }}>
                            ตั้งค่ารายวิชา
                        </Button>
                    </>
                }
            />

            {course.status === 'draft' && (
                <Alert severity="info" sx={{ mb: 2 }}>
                    รายวิชานี้ยังเป็นฉบับร่าง นักเรียนยังไม่เห็น เมื่อเตรียมเนื้อหาเสร็จ ให้เปลี่ยนสถานะเป็น "เปิดเรียน" ที่ปุ่มตั้งค่ารายวิชา
                </Alert>
            )}

            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
                <Tab label="เนื้อหา" />
                <Tab label={`ประกาศ (${announcements.length})`} />
                <Tab label={`นักเรียน (${students.length})`} />
            </Tabs>

            {tab === 0 && (
                <Stack spacing={2}>
                    {sections.map((section, sIndex) => (
                        <Paper key={section.id} variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
                            <Stack direction="row" alignItems="flex-start" spacing={1} sx={{ p: 2, bgcolor: 'action.hover' }}>
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                                        {section.title}
                                    </Typography>
                                    {section.description && (
                                        <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                                            {section.description}
                                        </Typography>
                                    )}
                                </Box>
                                <Stack direction="row" sx={{ flexShrink: 0 }}>
                                    <Tooltip title="เลื่อนหน่วยขึ้น">
                                        <span>
                                            <IconButton size="small" disabled={sIndex === 0} onClick={() => router.post(`${base}/sections/${section.id}/move`, { direction: 'up' }, opts)}>
                                                <ArrowUpwardIcon fontSize="small" />
                                            </IconButton>
                                        </span>
                                    </Tooltip>
                                    <Tooltip title="เลื่อนหน่วยลง">
                                        <span>
                                            <IconButton
                                                size="small"
                                                disabled={sIndex === sections.length - 1}
                                                onClick={() => router.post(`${base}/sections/${section.id}/move`, { direction: 'down' }, opts)}
                                            >
                                                <ArrowDownwardIcon fontSize="small" />
                                            </IconButton>
                                        </span>
                                    </Tooltip>
                                    <Tooltip title="แก้ไขหน่วย">
                                        <IconButton size="small" onClick={() => setSectionDialog({ section })}>
                                            <EditOutlinedIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                    <Tooltip title="ลบหน่วย">
                                        <span>
                                            <IconButton
                                                size="small"
                                                disabled={sections.length <= 1}
                                                onClick={() =>
                                                    setConfirm({
                                                        title: `ลบ "${section.title}"`,
                                                        text: 'บทเรียนและไฟล์ในหน่วยนี้จะถูกลบถาวร ข้อสอบจะถูกนำออกจากรายวิชาเท่านั้น ข้อสอบและผลสอบยังอยู่ในหน้าแบบทดสอบ',
                                                        action: () => router.delete(`${base}/sections/${section.id}`, opts),
                                                    })
                                                }
                                            >
                                                <DeleteOutlineIcon fontSize="small" />
                                            </IconButton>
                                        </span>
                                    </Tooltip>
                                </Stack>
                            </Stack>

                            {section.items.length === 0 && (
                                <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1.5 }}>
                                    ยังไม่มีบทเรียนหรือข้อสอบในหน่วยนี้
                                </Typography>
                            )}

                            {section.items.map((item, iIndex) => (
                                <ItemRow
                                    key={item.id}
                                    item={item}
                                    first={iIndex === 0}
                                    last={iIndex === section.items.length - 1}
                                    base={base}
                                    onEdit={() =>
                                        item.type === 'assignment' ? setAssignmentDialog({ sectionId: section.id, item }) : setLessonDialog({ sectionId: section.id, item })
                                    }
                                    onDelete={() =>
                                        setConfirm({
                                            ...{
                                                lesson: { title: `ลบบทเรียน "${item.title}"`, text: 'บทเรียน ไฟล์แนบ และความคืบหน้าของนักเรียนในบทนี้จะถูกลบถาวร' },
                                                assignment: { title: `ลบงาน "${item.title}"`, text: 'งานที่นักเรียนส่ง ไฟล์ และคะแนนของงานนี้จะถูกลบถาวร' },
                                                exam: { title: `นำ "${item.title}" ออกจากรายวิชา`, text: 'ข้อสอบและผลสอบยังอยู่ในหน้าแบบทดสอบ นำกลับเข้ามาใหม่ได้' },
                                            }[item.type],
                                            action: () => router.delete(`${base}/items/${item.id}`, opts),
                                        })
                                    }
                                />
                            ))}

                            <Stack direction="row" spacing={1} sx={{ p: 1.5, borderTop: 1, borderColor: 'divider' }} flexWrap="wrap" useFlexGap>
                                <Button size="small" startIcon={<ArticleOutlinedIcon />} onClick={() => setLessonDialog({ sectionId: section.id })}>
                                    + บทเรียน
                                </Button>
                                <Button size="small" startIcon={<AssignmentOutlinedIcon />} onClick={() => setAssignmentDialog({ sectionId: section.id })}>
                                    + งาน
                                </Button>
                                <Button size="small" startIcon={<QuizOutlinedIcon />} onClick={() => setExamDialog(section.id)}>
                                    + ข้อสอบ
                                </Button>
                            </Stack>
                        </Paper>
                    ))}

                    <Button variant="outlined" onClick={() => setSectionDialog({})} sx={{ borderRadius: 2, borderStyle: 'dashed', py: 1.5 }}>
                        + เพิ่มหน่วยการเรียน
                    </Button>

                    <Box sx={{ pt: 2 }}>
                        <Button
                            color="error"
                            startIcon={<DeleteOutlineIcon />}
                            onClick={() =>
                                setConfirm({
                                    title: `ลบรายวิชา "${course.title}"`,
                                    text: 'บทเรียน ไฟล์ การลงทะเบียน และความคืบหน้าทั้งหมดจะถูกลบถาวร ข้อสอบและผลสอบยังอยู่ในหน้าแบบทดสอบ ถ้าแค่จบภาคเรียน ให้เปลี่ยนสถานะเป็น "จบภาคแล้ว" แทน',
                                    action: () => router.delete(base),
                                })
                            }
                        >
                            ลบรายวิชา
                        </Button>
                    </Box>
                </Stack>
            )}

            {tab === 1 && (
                <Stack spacing={2}>
                    <Button variant="contained" onClick={() => setAnnouncementDialog({})} sx={{ alignSelf: 'flex-start', borderRadius: 2 }}>
                        + ลงประกาศ
                    </Button>
                    {announcements.length === 0 ? (
                        <Alert severity="info">ยังไม่มีประกาศ ประกาศใหม่จะแจ้งเตือนนักเรียนทุกคนในรายวิชา</Alert>
                    ) : (
                        <AnnouncementList
                            items={announcements}
                            onEdit={(a) => setAnnouncementDialog({ announcement: a })}
                            onDelete={(a) =>
                                setConfirm({ title: `ลบประกาศ "${a.title}"`, text: 'ลบแล้วนักเรียนจะไม่เห็นประกาศนี้อีก', action: () => router.delete(`${base}/announcements/${a.id}`, opts) })
                            }
                        />
                    )}
                </Stack>
            )}

            {tab === 2 && <StudentTable students={students} totalItems={totalItems} />}

            {announcementDialog && <AnnouncementDialog courseId={course.id} announcement={announcementDialog.announcement} onClose={() => setAnnouncementDialog(null)} />}

            {lessonDialog && (
                <LessonDialog courseId={course.id} sections={sections} sectionId={lessonDialog.sectionId} item={lessonDialog.item} onClose={() => setLessonDialog(null)} />
            )}
            {assignmentDialog && (
                <AssignmentDialog
                    courseId={course.id}
                    sections={sections}
                    sectionId={assignmentDialog.sectionId}
                    item={assignmentDialog.item}
                    onClose={() => setAssignmentDialog(null)}
                />
            )}
            {examDialog !== null && <ExamDialog courseId={course.id} sections={sections} sectionId={examDialog} forms={forms} onClose={() => setExamDialog(null)} />}
            {sectionDialog && <SectionDialog courseId={course.id} section={sectionDialog.section} onClose={() => setSectionDialog(null)} />}

            <Dialog open={confirm !== null} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth>
                <DialogTitle>{confirm?.title}</DialogTitle>
                <DialogContent>
                    <DialogContentText>{confirm?.text}</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirm(null)}>ยกเลิก</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => {
                            confirm?.action();
                            setConfirm(null);
                        }}
                    >
                        ยืนยัน
                    </Button>
                </DialogActions>
            </Dialog>
        </AuthLayout>
    );
}

function ItemRow({ item, first, last, base, onEdit, onDelete }: { item: Item; first: boolean; last: boolean; base: string; onEdit: () => void; onDelete: () => void }) {
    const opts = { preserveScroll: true };
    const isLesson = item.type === 'lesson';
    const files = item.lesson?.attachments.length ?? 0;

    return (
        <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'stretch', sm: 'center' }}
            spacing={1}
            sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: 'divider', opacity: item.is_published ? 1 : 0.6 }}
        >
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                {isLesson ? (
                    <ArticleOutlinedIcon color="primary" />
                ) : item.type === 'assignment' ? (
                    <AssignmentOutlinedIcon color="success" />
                ) : (
                    <QuizOutlinedIcon color="secondary" />
                )}
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ overflowWrap: 'anywhere' }}>{item.title}</Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 0.25 }}>
                        {!item.is_published && <Chip size="small" label="ซ่อนอยู่" />}
                        {isLesson && item.lesson?.video_url && <Chip size="small" variant="outlined" icon={<OndemandVideoOutlinedIcon />} label="วิดีโอ" />}
                        {isLesson && files > 0 && <Chip size="small" variant="outlined" icon={<AttachFileIcon />} label={`${files} ไฟล์`} />}
                        {item.assignment && (
                            <Typography variant="caption" color="text.secondary">
                                เต็ม {formatScore(item.assignment.max_score)} • {formatDue(item.assignment.due_at)} • ส่งแล้ว {item.assignment.submitted_count} คน
                                {item.assignment.ungraded_count > 0 && ` • รอตรวจ ${item.assignment.ungraded_count}`}
                            </Typography>
                        )}
                        {item.exam && (
                            <Typography variant="caption" color="text.secondary">
                                ข้อสอบ {item.exam.questions_count} ข้อ • ส่งแล้ว {item.exam.finished_count} คน
                            </Typography>
                        )}
                    </Stack>
                </Box>
            </Stack>
            <Stack direction="row" justifyContent="flex-end" sx={{ flexShrink: 0 }}>
                <IconButton size="small" disabled={first} onClick={() => router.patch(`${base}/items/${item.id}`, { direction: 'up' }, opts)} aria-label="เลื่อนขึ้น">
                    <ArrowUpwardIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" disabled={last} onClick={() => router.patch(`${base}/items/${item.id}`, { direction: 'down' }, opts)} aria-label="เลื่อนลง">
                    <ArrowDownwardIcon fontSize="small" />
                </IconButton>
                <Tooltip title={item.is_published ? 'ซ่อนจากนักเรียน' : 'แสดงให้นักเรียนเห็น'}>
                    <IconButton size="small" onClick={() => router.patch(`${base}/items/${item.id}`, { is_published: !item.is_published }, opts)}>
                        {item.is_published ? <VisibilityOutlinedIcon fontSize="small" /> : <VisibilityOffOutlinedIcon fontSize="small" />}
                    </IconButton>
                </Tooltip>
                {item.assignment && (
                    <Tooltip title="ตรวจงาน">
                        <IconButton size="small" component={Link} href={`${base}/assignments/${item.assignment.id}`} color={item.assignment.ungraded_count ? 'primary' : 'default'}>
                            <GradingOutlinedIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                )}
                {item.type !== 'exam' ? (
                    <Tooltip title={isLesson ? 'แก้ไขบทเรียน' : 'แก้ไขงาน'}>
                        <IconButton size="small" onClick={onEdit}>
                            <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                ) : (
                    <>
                        <Tooltip title="แก้ไขข้อสอบ">
                            <IconButton size="small" component={Link} href={`/forms/${item.exam?.form_id}/edit`}>
                                <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title="หน้าคุมสอบ / ดูคะแนน">
                            <IconButton size="small" component={Link} href={`/exams/${item.exam?.id}/monitor`}>
                                <MonitorHeartOutlinedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </>
                )}
                <Tooltip title={item.type === 'exam' ? 'นำออกจากรายวิชา' : 'ลบ'}>
                    <IconButton size="small" onClick={onDelete}>
                        <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Stack>
        </Stack>
    );
}

function SectionSelect({ sections, value, onChange, error }: { sections: Section[]; value: number; onChange: (id: number) => void; error?: string }) {
    return (
        <TextField select label="หน่วยการเรียน" value={value} onChange={(e) => onChange(Number(e.target.value))} error={!!error} helperText={error} fullWidth>
            {sections.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                    {s.title}
                </MenuItem>
            ))}
        </TextField>
    );
}

function LessonDialog({ courseId, sections, sectionId, item, onClose }: { courseId: number; sections: Section[]; sectionId: number; item?: Item; onClose: () => void }) {
    const lesson = item?.lesson;
    const existing = lesson?.attachments ?? [];
    const form = useForm({
        section_id: sectionId,
        title: item?.title ?? '',
        content: lesson?.content ?? '',
        video_url: lesson?.video_url ?? '',
        is_published: item?.is_published ?? true,
        files: [] as File[],
        remove_attachment_ids: [] as number[],
    });
    const tooBig = tooLarge(form.data.files);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(lesson ? `/courses/${courseId}/lessons/${lesson.id}` : `/courses/${courseId}/lessons`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    return (
        <Dialog open onClose={form.processing ? undefined : onClose} fullWidth maxWidth="md">
            <form onSubmit={submit}>
                <DialogTitle>{lesson ? 'แก้ไขบทเรียน' : 'เพิ่มบทเรียน'}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <SectionSelect sections={sections} value={form.data.section_id} onChange={(id) => form.setData('section_id', id)} error={form.errors.section_id} />
                        <TextField
                            label="ชื่อบทเรียน"
                            required
                            autoFocus
                            value={form.data.title}
                            onChange={(e) => form.setData('title', e.target.value)}
                            error={!!form.errors.title}
                            helperText={form.errors.title}
                        />
                        <TextField
                            label="เนื้อหา"
                            multiline
                            minRows={6}
                            value={form.data.content}
                            onChange={(e) => form.setData('content', e.target.value)}
                            error={!!form.errors.content}
                            helperText={form.errors.content || 'พิมพ์เป็นข้อความธรรมดา ขึ้นบรรทัดใหม่ได้ ลิงก์ที่ขึ้นต้นด้วย https:// จะกดได้'}
                        />
                        <TextField
                            label="ลิงก์วิดีโอ"
                            placeholder="https://www.youtube.com/watch?v=..."
                            value={form.data.video_url}
                            onChange={(e) => form.setData('video_url', e.target.value)}
                            error={!!form.errors.video_url}
                            helperText={form.errors.video_url || 'ลิงก์ YouTube จะเล่นในหน้าบทเรียน ลิงก์อื่นแสดงเป็นปุ่มเปิด แนะนำอัปโหลดวิดีโอขึ้น YouTube แบบไม่เป็นสาธารณะ'}
                        />

                        <FileField
                            existing={existing}
                            removeIds={form.data.remove_attachment_ids}
                            onRemoveIdsChange={(ids) => form.setData('remove_attachment_ids', ids)}
                            files={form.data.files}
                            onFilesChange={(files) => form.setData('files', files)}
                            maxFiles={MAX_FILES}
                            errors={form.errors as Record<string, string>}
                        />

                        <FormControlLabel
                            control={<Switch checked={form.data.is_published} onChange={(e) => form.setData('is_published', e.target.checked)} />}
                            label="แสดงให้นักเรียนเห็น"
                        />
                    </Stack>
                    {form.progress && <LinearProgress variant="determinate" value={form.progress.percentage ?? 0} sx={{ mt: 2 }} />}
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose} disabled={form.processing}>
                        ยกเลิก
                    </Button>
                    <Button type="submit" variant="contained" disabled={form.processing || tooBig}>
                        บันทึก
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

function AssignmentDialog({ courseId, sections, sectionId, item, onClose }: { courseId: number; sections: Section[]; sectionId: number; item?: Item; onClose: () => void }) {
    const a = item?.assignment;
    const form = useForm({
        section_id: sectionId,
        title: a?.title ?? '',
        instructions: a?.instructions ?? '',
        max_score: a ? String(a.max_score) : '10',
        due_at: a?.due_at_input ?? '',
        allow_late: a?.allow_late ?? true,
        is_published: item?.is_published ?? true,
        files: [] as File[],
        remove_attachment_ids: [] as number[],
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(a ? `/courses/${courseId}/assignments/${a.id}` : `/courses/${courseId}/assignments`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    return (
        <Dialog open onClose={form.processing ? undefined : onClose} fullWidth maxWidth="md">
            <form onSubmit={submit}>
                <DialogTitle>{a ? 'แก้ไขงาน' : 'มอบหมายงาน'}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <SectionSelect sections={sections} value={form.data.section_id} onChange={(id) => form.setData('section_id', id)} error={form.errors.section_id} />
                        <TextField
                            label="ชื่องาน"
                            placeholder="เช่น ใบงานที่ 1 ติดตั้งระบบปฏิบัติการ"
                            required
                            autoFocus
                            value={form.data.title}
                            onChange={(e) => form.setData('title', e.target.value)}
                            error={!!form.errors.title}
                            helperText={form.errors.title}
                        />
                        <TextField
                            label="คำสั่งงาน"
                            multiline
                            minRows={5}
                            value={form.data.instructions}
                            onChange={(e) => form.setData('instructions', e.target.value)}
                            error={!!form.errors.instructions}
                            helperText={form.errors.instructions || 'บอกสิ่งที่ต้องทำและรูปแบบการส่ง ลิงก์ที่ขึ้นต้นด้วย https:// จะกดได้'}
                        />
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                            <TextField
                                label="คะแนนเต็ม"
                                type="number"
                                required
                                inputProps={{ min: 0.5, max: 1000, step: 0.5 }}
                                value={form.data.max_score}
                                onChange={(e) => form.setData('max_score', e.target.value)}
                                error={!!form.errors.max_score}
                                helperText={form.errors.max_score}
                                sx={{ flex: 1 }}
                            />
                            <TextField
                                label="กำหนดส่ง"
                                type="datetime-local"
                                value={form.data.due_at}
                                onChange={(e) => form.setData('due_at', e.target.value)}
                                error={!!form.errors.due_at}
                                helperText={form.errors.due_at || 'ปล่อยว่างถ้าไม่มีกำหนด (เวลาประเทศไทย)'}
                                InputLabelProps={{ shrink: true }}
                                sx={{ flex: 2 }}
                            />
                        </Stack>
                        <FormControlLabel
                            control={<Switch checked={form.data.allow_late} onChange={(e) => form.setData('allow_late', e.target.checked)} />}
                            label="รับงานที่ส่งหลังกำหนด (ระบบจะทำเครื่องหมายว่าส่งช้า)"
                        />
                        <FileField
                            label="ไฟล์ประกอบคำสั่งงาน"
                            existing={a?.attachments ?? []}
                            removeIds={form.data.remove_attachment_ids}
                            onRemoveIdsChange={(ids) => form.setData('remove_attachment_ids', ids)}
                            files={form.data.files}
                            onFilesChange={(files) => form.setData('files', files)}
                            maxFiles={MAX_FILES}
                            errors={form.errors as Record<string, string>}
                        />
                        <FormControlLabel
                            control={<Switch checked={form.data.is_published} onChange={(e) => form.setData('is_published', e.target.checked)} />}
                            label="แสดงให้นักเรียนเห็น"
                        />
                    </Stack>
                    {form.progress && <LinearProgress variant="determinate" value={form.progress.percentage ?? 0} sx={{ mt: 2 }} />}
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose} disabled={form.processing}>
                        ยกเลิก
                    </Button>
                    <Button type="submit" variant="contained" disabled={form.processing || tooLarge(form.data.files)}>
                        บันทึก
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

function ExamDialog({ courseId, sections, sectionId, forms, onClose }: { courseId: number; sections: Section[]; sectionId: number; forms: Props['forms']; onClose: () => void }) {
    const form = useForm({ section_id: sectionId, form_id: forms[0]?.id ?? '' });

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle>เพิ่มข้อสอบเข้ารายวิชา</DialogTitle>
            <DialogContent>
                {forms.length === 0 ? (
                    <Alert severity="info" sx={{ mt: 1 }}>
                        ไม่มีแบบทดสอบที่ยังไม่ได้อยู่ในรายวิชา สร้างแบบทดสอบใหม่ที่หน้าแบบทดสอบก่อน แล้วกลับมาเพิ่มที่นี่
                    </Alert>
                ) : (
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <SectionSelect sections={sections} value={form.data.section_id} onChange={(id) => form.setData('section_id', id)} error={form.errors.section_id} />
                        <TextField
                            select
                            label="แบบทดสอบ"
                            value={form.data.form_id}
                            onChange={(e) => form.setData('form_id', e.target.value)}
                            error={!!form.errors.form_id}
                            helperText={form.errors.form_id || 'นักเรียนที่ลงทะเบียนรายวิชาเข้าสอบได้ทันที ไม่ต้องเลือกชั้นเรียนในแบบทดสอบซ้ำ'}
                        >
                            {forms.map((f) => (
                                <MenuItem key={f.id} value={f.id}>
                                    {f.title}
                                </MenuItem>
                            ))}
                        </TextField>
                    </Stack>
                )}
            </DialogContent>
            <DialogActions>
                {forms.length === 0 && (
                    <Button component={Link} href="/forms/create">
                        สร้างแบบทดสอบ
                    </Button>
                )}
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

function SectionDialog({ courseId, section, onClose }: { courseId: number; section?: Section; onClose: () => void }) {
    const form = useForm({ title: section?.title ?? '', description: section?.description ?? '' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onClose };
        if (section) form.put(`/courses/${courseId}/sections/${section.id}`, opts);
        else form.post(`/courses/${courseId}/sections`, opts);
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm">
            <form onSubmit={submit}>
                <DialogTitle>{section ? 'แก้ไขหน่วยการเรียน' : 'เพิ่มหน่วยการเรียน'}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <TextField
                            label="ชื่อหน่วย"
                            placeholder="เช่น หน่วยที่ 2 ระบบปฏิบัติการ"
                            required
                            autoFocus
                            value={form.data.title}
                            onChange={(e) => form.setData('title', e.target.value)}
                            error={!!form.errors.title}
                            helperText={form.errors.title}
                        />
                        <TextField
                            label="คำอธิบาย"
                            multiline
                            minRows={2}
                            value={form.data.description}
                            onChange={(e) => form.setData('description', e.target.value)}
                            error={!!form.errors.description}
                            helperText={form.errors.description}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>ยกเลิก</Button>
                    <Button type="submit" variant="contained" disabled={form.processing}>
                        บันทึก
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

function AnnouncementDialog({ courseId, announcement, onClose }: { courseId: number; announcement?: Announcement; onClose: () => void }) {
    const form = useForm({ title: announcement?.title ?? '', body: announcement?.body ?? '', pinned: announcement?.pinned ?? false });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onClose };
        if (announcement) form.put(`/courses/${courseId}/announcements/${announcement.id}`, opts);
        else form.post(`/courses/${courseId}/announcements`, opts);
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm">
            <form onSubmit={submit}>
                <DialogTitle>{announcement ? 'แก้ไขประกาศ' : 'ลงประกาศ'}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <TextField
                            label="หัวข้อ"
                            required
                            autoFocus
                            value={form.data.title}
                            onChange={(e) => form.setData('title', e.target.value)}
                            error={!!form.errors.title}
                            helperText={form.errors.title}
                        />
                        <TextField
                            label="รายละเอียด"
                            multiline
                            minRows={4}
                            value={form.data.body}
                            onChange={(e) => form.setData('body', e.target.value)}
                            error={!!form.errors.body}
                            helperText={form.errors.body}
                        />
                        <FormControlLabel
                            control={<Switch checked={form.data.pinned} onChange={(e) => form.setData('pinned', e.target.checked)} />}
                            label="ปักหมุดไว้บนสุด"
                        />
                        {!announcement && (
                            <Typography variant="body2" color="text.secondary">
                                นักเรียนทุกคนในรายวิชาจะได้รับการแจ้งเตือน (ถ้ารายวิชาเปิดเรียนอยู่)
                            </Typography>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>ยกเลิก</Button>
                    <Button type="submit" variant="contained" disabled={form.processing}>
                        {announcement ? 'บันทึก' : 'ลงประกาศ'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

function StudentTable({ students, totalItems }: { students: Student[]; totalItems: number }) {
    if (students.length === 0) {
        return <Alert severity="info">ยังไม่มีนักเรียนลงทะเบียน มอบรายวิชาให้ชั้นเรียนที่ปุ่ม "ตั้งค่ารายวิชา" นักเรียนในชั้นจะลงทะเบียนอัตโนมัติ</Alert>;
    }

    return (
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell>เลขประจำตัว</TableCell>
                        <TableCell>ชื่อ-นามสกุล</TableCell>
                        <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>ชั้น/ห้อง</TableCell>
                        <TableCell sx={{ minWidth: 140 }}>ความคืบหน้า</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {students.map((s) => {
                        const percent = totalItems ? Math.floor((s.done * 100) / totalItems) : 0;
                        return (
                            <TableRow key={s.id}>
                                <TableCell>{s.student_number}</TableCell>
                                <TableCell>{s.name}</TableCell>
                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{s.classroom ?? '-'}</TableCell>
                                <TableCell>
                                    <Stack direction="row" alignItems="center" spacing={1}>
                                        <LinearProgress variant="determinate" value={percent} sx={{ flex: 1, height: 8, borderRadius: 4 }} />
                                        <Typography variant="caption" sx={{ minWidth: 44, textAlign: 'right' }}>
                                            {s.done}/{totalItems}
                                        </Typography>
                                    </Stack>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    );
}
