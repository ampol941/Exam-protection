import { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Avatar,
    Box,
    Button,
    Card,
    Chip,
    Divider,
    FormControlLabel,
    InputAdornment,
    List,
    ListItemButton,
    ListItemText,
    MenuItem,
    Paper,
    Snackbar,
    Stack,
    Switch,
    TextField,
    Tooltip,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import { Link, router, usePage } from '@inertiajs/react';
import RateReviewIcon from '@mui/icons-material/RateReview';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SaveIcon from '@mui/icons-material/Save';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';

import AuthLayout from '@/layouts/AuthLayout';
import { index as gradingIndex, update as gradingUpdate } from '@/actions/App/Http/Controllers/GradingController';
import { monitor } from '@/actions/App/Http/Controllers/ExamController';

type Item = {
    id: string;
    order: number;
    question_text: string;
    description?: string | null;
    image_url?: string | null;
    model_answer?: string | null;
    max_points: number;
    student_answer?: string | null;
    awarded_points: number | null;
    effective_points: number;
    status: 'correct' | 'wrong' | 'partial' | 'pending' | 'unanswered';
    auto_correct: boolean;
    feedback?: string | null;
    graded_at?: string | null;
    graded_by?: string | null;
};

/** ชื่อพร้อมรอบสอบแก้ (รอบแรกไม่ต่อท้าย) */
function withAttempt(p: { name: string; attempt?: number; attempt_label?: string }): string {
    return p.attempt && p.attempt > 1 ? `${p.name} (${p.attempt_label})` : p.name;
}

type ParticipantRow = {
    id: string;
    attempt?: number;
    attempt_label?: string;
    name: string;
    number: string;
    room: string;
    score: number | null;
    pending: number;
    graded: number;
    total: number;
};

type Props = {
    exam: { id: string; title: string; form_title: string };
    answerQuestionCount: number;
    participants: ParticipantRow[];
    selected: (Omit<ParticipantRow, 'pending' | 'graded' | 'total'> & { items: Item[] }) | null;
    totalPending: number;
};

type Draft = Record<string, { points: string; feedback: string }>;

function fmt(n: number) {
    return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function draftFrom(items: Item[]): Draft {
    const d: Draft = {};
    items.forEach((it) => {
        d[it.id] = {
            points: it.awarded_points !== null && it.awarded_points !== undefined ? fmt(Number(it.awarded_points)) : '',
            feedback: it.feedback ?? '',
        };
    });
    return d;
}

export default function Grading({ exam, answerQuestionCount, participants, selected, totalPending }: Props) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const { errors, flash } = usePage().props as any;

    const [onlyPending, setOnlyPending] = useState(false);
    const [search, setSearch] = useState('');
    const [draft, setDraft] = useState<Draft>(() => draftFrom(selected?.items ?? []));
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    // เปลี่ยนนักเรียน / ข้อมูลใหม่จาก server → รีเซ็ตฟอร์ม
    useEffect(() => {
        setDraft(draftFrom(selected?.items ?? []));
    }, [selected?.id, selected?.items]);

    useEffect(() => {
        if (flash?.success) setToast(flash.success);
    }, [flash?.success]);

    const dirty = useMemo(() => {
        if (!selected) return false;
        const base = draftFrom(selected.items);
        return selected.items.some(
            (it) => base[it.id].points !== draft[it.id]?.points || base[it.id].feedback !== draft[it.id]?.feedback
        );
    }, [draft, selected]);

    const filtered = participants.filter((p) => {
        if (onlyPending && p.pending === 0) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return p.name.toLowerCase().includes(q) || p.number.includes(q) || p.room.toLowerCase().includes(q);
    });

    const currentIndex = participants.findIndex((p) => p.id === selected?.id);
    const nextParticipant =
        participants.slice(currentIndex + 1).find((p) => p.pending > 0) ??
        participants.slice(0, Math.max(currentIndex, 0)).find((p) => p.pending > 0) ??
        participants[currentIndex + 1] ??
        null;

    const gotoParticipant = (id: string) => {
        if (id === selected?.id) return;
        if (dirty && !window.confirm('มีคะแนนที่ยังไม่ได้บันทึก ต้องการออกจากหน้านี้หรือไม่?')) return;
        router.get(gradingIndex(exam.id).url, { participant: id }, { preserveScroll: false });
    };

    // ยอดคะแนนข้อเขียนของคนนี้ตามที่กรอกอยู่ (ช่องว่าง = ใช้ผลตรวจอัตโนมัติ)
    const draftTotal = (selected?.items ?? []).reduce((sum, it) => {
        const v = draft[it.id]?.points;
        if (v !== undefined && v !== '' && !Number.isNaN(Number(v))) return sum + Number(v);
        // ช่องว่าง = ผลตรวจอัตโนมัติ (ตรงเฉลย = เต็ม, ไม่ตรง = 0)
        return sum + (it.auto_correct ? Number(it.max_points) : 0);
    }, 0);
    const maxTotal = (selected?.items ?? []).reduce((s, it) => s + Number(it.max_points), 0);

    const setField = (id: string, key: 'points' | 'feedback', value: string) =>
        setDraft((prev) => ({ ...prev, [id]: { ...prev[id], [key]: value } }));

    const save = (goNext: boolean) => {
        if (!selected) return;
        setSaving(true);
        router.post(
            gradingUpdate([exam.id, selected.id]).url,
            {
                grades: selected.items.map((it) => ({
                    id: it.id,
                    points: draft[it.id]?.points === '' ? null : Number(draft[it.id]?.points),
                    feedback: draft[it.id]?.feedback ?? '',
                })),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (goNext && nextParticipant && nextParticipant.id !== selected.id) {
                        router.get(gradingIndex(exam.id).url, { participant: nextParticipant.id });
                    }
                },
                onFinish: () => setSaving(false),
            }
        );
    };

    const itemError = (index: number) => errors?.[`grades.${index}.points`] || errors?.[`grades.${index}.id`];

    const studentList = (
        <Card variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <Box sx={{ p: 1.5 }}>
                <TextField size="small" fullWidth placeholder="ค้นหาชื่อ / รหัส / ห้อง" value={search} onChange={(e) => setSearch(e.target.value)} />
                <FormControlLabel
                    control={<Switch size="small" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />}
                    label={<Typography variant="body2">เฉพาะที่ยังรอตรวจ</Typography>}
                    sx={{ mt: 1 }}
                />
            </Box>
            <Divider />
            <List dense sx={{ maxHeight: { md: 'calc(100vh - 320px)' }, overflowY: 'auto', p: 0 }}>
                {filtered.length === 0 && (
                    <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
                        ไม่พบผู้เข้าสอบ
                    </Typography>
                )}
                {filtered.map((p) => (
                    <ListItemButton key={p.id} selected={p.id === selected?.id} onClick={() => gotoParticipant(p.id)}>
                        <ListItemText
                            primary={withAttempt(p)}
                            secondary={`${p.number} • ${p.room}${p.score !== null ? ` • ${fmt(p.score)} คะแนน` : ''}`}
                            primaryTypographyProps={{ noWrap: true, fontWeight: 600 }}
                            secondaryTypographyProps={{ noWrap: true }}
                        />
                        {p.pending > 0 ? (
                            <Chip size="small" color="warning" label={`รอ ${p.pending}`} />
                        ) : (
                            <CheckCircleIcon fontSize="small" color="success" />
                        )}
                    </ListItemButton>
                ))}
            </List>
        </Card>
    );

    return (
        <AuthLayout mode={1}>
            {/* Header */}
            <Card
                elevation={0}
                sx={{
                    mb: 3,
                    p: { xs: 2, md: 3 },
                    borderRadius: 3,
                    border: `1px solid ${theme.palette.divider}`,
                }}
            >
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
                    <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                        <Avatar sx={{ bgcolor: 'primary.main' }}>
                            <RateReviewIcon />
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography variant="h5" fontWeight={700} noWrap>
                                ตรวจข้อเขียน
                            </Typography>
                            <Typography variant="body2" color="text.secondary" noWrap>
                                {exam.form_title} ({exam.title})
                            </Typography>
                        </Box>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Chip
                            color={totalPending > 0 ? 'warning' : 'success'}
                            icon={totalPending > 0 ? <HourglassTopIcon /> : <CheckCircleIcon />}
                            label={totalPending > 0 ? `รอตรวจ ${totalPending} คำตอบ` : 'ตรวจครบแล้ว'}
                            sx={{ fontWeight: 600 }}
                        />
                        <Button component={Link} href={monitor(exam.id).url} startIcon={<ArrowBackIcon />} variant="outlined" sx={{ borderRadius: 2 }}>
                            หน้าคุมสอบ
                        </Button>
                    </Stack>
                </Stack>
            </Card>

            {answerQuestionCount === 0 ? (
                <Alert severity="info">แบบทดสอบนี้ไม่มีคำถามแบบพิมพ์ตอบ ระบบตรวจข้อปรนัยให้อัตโนมัติแล้ว</Alert>
            ) : participants.length === 0 ? (
                <Alert severity="info">ยังไม่มีผู้เข้าสอบที่ส่งข้อสอบแล้ว</Alert>
            ) : (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '300px 1fr' }, gap: 3, alignItems: 'start' }}>
                    {/* รายชื่อ (มือถือ: เลือกจาก dropdown) */}
                    {isMobile ? (
                        <TextField
                            select
                            size="small"
                            label="ผู้เข้าสอบ"
                            value={selected?.id ?? ''}
                            onChange={(e) => gotoParticipant(e.target.value)}
                        >
                            {participants.map((p) => (
                                <MenuItem key={p.id} value={p.id}>
                                    {withAttempt(p)} ({p.number}) {p.pending > 0 ? `— รอ ${p.pending}` : '✓'}
                                </MenuItem>
                            ))}
                        </TextField>
                    ) : (
                        <Box sx={{ position: 'sticky', top: 16 }}>{studentList}</Box>
                    )}

                    {/* คำตอบของนักเรียนที่เลือก */}
                    {selected && (
                        <Box sx={{ pb: 12 }}>
                            <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 2 }}>
                                <Box>
                                    <Typography variant="h6" fontWeight={700}>
                                        {withAttempt(selected as any)}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        {selected.number} • {selected.room}
                                    </Typography>
                                </Box>
                                {selected.score !== null && (
                                    <Typography variant="body2" color="text.secondary">
                                        คะแนนรวมปัจจุบัน <b>{fmt(Number(selected.score))}</b>
                                    </Typography>
                                )}
                            </Stack>

                            <Stack spacing={2}>
                                {selected.items.map((it, index) => {
                                    const value = draft[it.id]?.points ?? '';
                                    const numeric = value === '' ? null : Number(value);
                                    const invalid = numeric !== null && (Number.isNaN(numeric) || numeric < 0 || numeric > it.max_points);
                                    const half = Math.round((it.max_points / 2) * 2) / 2;

                                    return (
                                        <Paper key={it.id} variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
                                            <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
                                                <Typography fontWeight={700}>
                                                    ข้อ {it.order}. {it.question_text}
                                                </Typography>
                                                <Chip size="small" variant="outlined" label={`เต็ม ${fmt(it.max_points)}`} sx={{ flexShrink: 0 }} />
                                            </Stack>

                                            {it.description && (
                                                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                                    {it.description}
                                                </Typography>
                                            )}
                                            {it.image_url && (
                                                <Box component="img" src={it.image_url} alt="" sx={{ maxWidth: '100%', maxHeight: 240, borderRadius: 1, mb: 1 }} />
                                            )}

                                            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', mb: 1.5 }}>
                                                <Typography variant="caption" color="text.secondary">
                                                    คำตอบของนักเรียน
                                                </Typography>
                                                <Typography sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                                    {it.student_answer?.trim() ? it.student_answer : <i>(ไม่ได้ตอบ)</i>}
                                                </Typography>
                                            </Box>

                                            {it.model_answer && (
                                                <Box sx={{ p: 1.5, borderRadius: 2, border: `1px dashed ${theme.palette.success.main}`, mb: 1.5 }}>
                                                    <Typography variant="caption" color="success.main">
                                                        เฉลย / แนวคำตอบ
                                                    </Typography>
                                                    <Typography sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{it.model_answer}</Typography>
                                                </Box>
                                            )}

                                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                                                {it.awarded_points !== null ? (
                                                    <Chip
                                                        size="small"
                                                        color="primary"
                                                        icon={<CheckCircleIcon />}
                                                        label={`ตรวจแล้ว${it.graded_by ? ` โดย ${it.graded_by}` : ''}`}
                                                    />
                                                ) : it.auto_correct ? (
                                                    <Chip size="small" color="success" icon={<AutoFixHighIcon />} label="ตรงเฉลย (ให้คะแนนเต็มอัตโนมัติ)" />
                                                ) : it.status === 'unanswered' ? (
                                                    <Chip size="small" label="ไม่ได้ตอบ (0 คะแนน)" />
                                                ) : (
                                                    <Chip size="small" color="warning" icon={<HourglassTopIcon />} label="รอตรวจ" />
                                                )}
                                            </Stack>

                                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
                                                <Box>
                                                    <Stack direction="row" spacing={0.75} sx={{ mb: 1 }}>
                                                        {[0, half, it.max_points]
                                                            .filter((v, i, arr) => arr.indexOf(v) === i)
                                                            .map((v) => (
                                                                <Button
                                                                    key={v}
                                                                    size="small"
                                                                    variant={numeric === v ? 'contained' : 'outlined'}
                                                                    color={v === 0 ? 'error' : v === it.max_points ? 'success' : 'primary'}
                                                                    onClick={() => setField(it.id, 'points', fmt(v))}
                                                                    sx={{ minWidth: 56, borderRadius: 2 }}
                                                                >
                                                                    {fmt(v)}
                                                                </Button>
                                                            ))}
                                                    </Stack>
                                                    <TextField
                                                        size="small"
                                                        type="number"
                                                        label="คะแนนที่ให้"
                                                        value={value}
                                                        onChange={(e) => setField(it.id, 'points', e.target.value)}
                                                        inputProps={{ min: 0, max: it.max_points, step: 0.5 }}
                                                        InputProps={{ endAdornment: <InputAdornment position="end">/ {fmt(it.max_points)}</InputAdornment> }}
                                                        error={invalid || !!itemError(index)}
                                                        helperText={
                                                            itemError(index) ||
                                                            (invalid
                                                                ? `0 - ${fmt(it.max_points)} คะแนน`
                                                                : value === ''
                                                                  ? `ยังไม่ให้คะแนน (ใช้ผลอัตโนมัติ: ${fmt(it.effective_points)})`
                                                                  : ' ')
                                                        }
                                                        sx={{ width: 200 }}
                                                    />
                                                    {value !== '' && (
                                                        <Tooltip title="ล้างคะแนนที่ให้ แล้วกลับไปใช้ผลตรวจอัตโนมัติ">
                                                            <Button size="small" color="inherit" onClick={() => setField(it.id, 'points', '')} sx={{ display: 'block', mt: 0.5 }}>
                                                                ล้างคะแนน
                                                            </Button>
                                                        </Tooltip>
                                                    )}
                                                </Box>
                                                <TextField
                                                    fullWidth
                                                    multiline
                                                    minRows={3}
                                                    size="small"
                                                    label="ความเห็นถึงนักเรียน (Feedback)"
                                                    placeholder="เช่น อธิบายได้ดี แต่ขาดตัวอย่างประกอบ"
                                                    value={draft[it.id]?.feedback ?? ''}
                                                    onChange={(e) => setField(it.id, 'feedback', e.target.value)}
                                                    inputProps={{ maxLength: 5000 }}
                                                    helperText="นักเรียนเห็นความเห็นนี้ในหน้าเฉลย (หลังเผยแพร่ผลสอบ)"
                                                />
                                            </Stack>
                                        </Paper>
                                    );
                                })}
                            </Stack>

                            {/* แถบบันทึก */}
                            <Paper
                                elevation={6}
                                sx={{
                                    position: 'fixed',
                                    left: { xs: 8, md: 'auto' },
                                    right: { xs: 8, md: 24 },
                                    bottom: 16,
                                    p: 1.5,
                                    borderRadius: 3,
                                    zIndex: 1200,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1.5,
                                    flexWrap: 'wrap',
                                }}
                            >
                                <Typography variant="body2" sx={{ mr: 'auto' }}>
                                    ข้อเขียนคนนี้: <b>{fmt(Math.round(draftTotal * 100) / 100)}</b> / {fmt(maxTotal)}
                                    {dirty && (
                                        <Typography component="span" variant="caption" color="warning.main" sx={{ ml: 1 }}>
                                            • ยังไม่บันทึก
                                        </Typography>
                                    )}
                                </Typography>
                                <Button variant="outlined" startIcon={<SaveIcon />} disabled={saving} onClick={() => save(false)} sx={{ borderRadius: 2 }}>
                                    บันทึก
                                </Button>
                                <Button
                                    variant="contained"
                                    endIcon={<NavigateNextIcon />}
                                    disabled={saving || !nextParticipant || nextParticipant.id === selected.id}
                                    onClick={() => save(true)}
                                    sx={{ borderRadius: 2 }}
                                >
                                    บันทึกและคนถัดไป
                                </Button>
                            </Paper>
                        </Box>
                    )}
                </Box>
            )}

            <Snackbar open={!!toast} autoHideDuration={3500} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
                <Alert severity="success" variant="filled" onClose={() => setToast(null)}>
                    {toast}
                </Alert>
            </Snackbar>
        </AuthLayout>
    );
}
