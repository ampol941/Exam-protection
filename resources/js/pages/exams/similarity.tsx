import { useMemo, useState } from 'react';
import {
    Accordion,
    AccordionDetails,
    AccordionSummary,
    Alert,
    Avatar,
    Box,
    Button,
    Card,
    Chip,
    FormControlLabel,
    Stack,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
    useTheme,
} from '@mui/material';
import { Link } from '@inertiajs/react';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ScreenSearchDesktopIcon from '@mui/icons-material/ScreenSearchDesktop';

import AuthLayout from '@/layouts/AuthLayout';
import { monitor } from '@/actions/App/Http/Controllers/ExamController';

type Person = { id: string; name: string; number: string; room: string; status: string; score: number | null };
type Evidence = {
    order: number;
    question: string;
    type: 'choice' | 'answer';
    kinds: Array<'same_wrong' | 'identical_text' | 'near_time'>;
    a_answer: string | null;
    b_answer: string | null;
    time_diff: number | null;
};
type Pair = {
    a: Person;
    b: Person;
    same_room: boolean;
    level: 'high' | 'medium';
    score: number;
    common_answered: number;
    agree: number;
    agree_ratio: number;
    both_wrong: number;
    same_wrong: number;
    expected_same_wrong: number;
    chance: number | null;
    identical_text: number;
    near_time: number;
    evidence: Evidence[];
};

type Props = {
    exam: { id: string; title: string; form_title: string };
    analysis: { participants_analyzed: number; questions: number; has_timing: boolean; pairs: Pair[] };
    nearTimeSeconds: number;
};

const KIND_LABEL: Record<Evidence['kinds'][number], { label: string; color: 'error' | 'warning' | 'info' }> = {
    same_wrong: { label: 'ผิดเหมือนกัน', color: 'error' },
    identical_text: { label: 'ข้อเขียนเหมือนกัน', color: 'warning' },
    near_time: { label: 'ตอบเวลาไล่เลี่ยกัน', color: 'info' },
};

function PersonLabel({ p }: { p: Person }) {
    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography fontWeight={700} noWrap>
                {p.name}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap component="div">
                {p.number} • ห้อง {p.room}
                {p.score !== null ? ` • ${p.score} คะแนน` : ''}
            </Typography>
        </Box>
    );
}

export default function Similarity({ exam, analysis, nearTimeSeconds }: Props) {
    const theme = useTheme();
    const [level, setLevel] = useState<'all' | 'high'>('all');
    const [sameRoomOnly, setSameRoomOnly] = useState(false);

    const pairs = useMemo(
        () => analysis.pairs.filter((p) => (level === 'all' || p.level === 'high') && (!sameRoomOnly || p.same_room)),
        [analysis.pairs, level, sameRoomOnly]
    );
    const highCount = analysis.pairs.filter((p) => p.level === 'high').length;

    return (
        <AuthLayout mode={1}>
            <Card elevation={0} sx={{ mb: 3, p: { xs: 2, md: 3 }, borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
                    <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                        <Avatar sx={{ bgcolor: 'error.main' }}>
                            <ScreenSearchDesktopIcon />
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography variant="h5" fontWeight={700} noWrap>
                                วิเคราะห์ความเหมือนของคำตอบ
                            </Typography>
                            <Typography variant="body2" color="text.secondary" noWrap>
                                {exam.form_title} ({exam.title})
                            </Typography>
                        </Box>
                    </Stack>
                    <Button component={Link} href={monitor(exam.id).url} startIcon={<ArrowBackIcon />} variant="outlined" sx={{ borderRadius: 2 }}>
                        หน้าคุมสอบ
                    </Button>
                </Stack>
            </Card>

            <Alert severity="info" variant="outlined" sx={{ mb: 2, borderRadius: 2 }}>
                <b>ผลนี้เป็นข้อสังเกตให้อาจารย์ตรวจสอบต่อ ไม่ใช่หลักฐานการทุจริต</b> ระบบเปรียบเทียบผู้เข้าสอบทุกคู่จาก
                (1) การตอบผิดเหมือนกันเกินกว่าที่ควรเป็นโดยบังเอิญ (คิดจากการเลือกตัวเลือกผิดของทั้งห้อง
                ข้อที่มีตัวลวงยอดนิยมจึงไม่ถูกนับว่าน่าสงสัย) (2) ข้อเขียนเหมือนกันทุกตัวอักษรที่ไม่ใช่เฉลย และ (3)
                ตอบเหมือนกันในเวลาห่างกันไม่เกิน {nearTimeSeconds} วินาที
            </Alert>
            {!analysis.has_timing && (
                <Alert severity="warning" variant="outlined" sx={{ mb: 2, borderRadius: 2 }}>
                    รอบสอบนี้ยังไม่มีข้อมูลเวลาที่ตอบแต่ละข้อ (บันทึกเฉพาะการสอบหลังอัปเดตระบบ) จึงยังไม่ใช้สัญญาณ "ตอบเวลาไล่เลี่ยกัน"
                </Alert>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ flex: 1 }}>
                    <Chip label={`วิเคราะห์ ${analysis.participants_analyzed} คน / ${analysis.questions} ข้อ`} variant="outlined" />
                    <Chip color="error" label={`น่าสงสัยมาก ${highCount} คู่`} />
                    <Chip color="warning" label={`ควรตรวจสอบ ${analysis.pairs.length - highCount} คู่`} />
                </Stack>
                <ToggleButtonGroup size="small" exclusive value={level} onChange={(_, v) => v && setLevel(v)}>
                    <ToggleButton value="all">ทั้งหมด</ToggleButton>
                    <ToggleButton value="high">เฉพาะน่าสงสัยมาก</ToggleButton>
                </ToggleButtonGroup>
                <FormControlLabel
                    control={<Switch size="small" checked={sameRoomOnly} onChange={(e) => setSameRoomOnly(e.target.checked)} />}
                    label={<Typography variant="body2">เฉพาะห้องเดียวกัน</Typography>}
                />
            </Stack>

            {pairs.length === 0 ? (
                <Alert severity="success" sx={{ borderRadius: 2 }}>
                    {analysis.participants_analyzed < 2
                        ? 'ต้องมีผู้เข้าสอบอย่างน้อย 2 คนจึงจะวิเคราะห์ได้'
                        : 'ไม่พบคู่ผู้เข้าสอบที่มีรูปแบบคำตอบเหมือนกันผิดปกติ'}
                </Alert>
            ) : (
                <Stack spacing={1.5}>
                    {pairs.map((p) => (
                        <Accordion
                            key={`${p.a.id}-${p.b.id}`}
                            disableGutters
                            elevation={0}
                            sx={{
                                borderRadius: '12px !important',
                                border: `1px solid ${p.level === 'high' ? theme.palette.error.light : theme.palette.warning.light}`,
                                '&:before': { display: 'none' },
                                overflow: 'hidden',
                            }}
                        >
                            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                <Stack spacing={1} sx={{ width: '100%', minWidth: 0, pr: 1 }}>
                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                        <Chip
                                            size="small"
                                            color={p.level === 'high' ? 'error' : 'warning'}
                                            label={p.level === 'high' ? 'น่าสงสัยมาก' : 'ควรตรวจสอบ'}
                                            sx={{ fontWeight: 700 }}
                                        />
                                        {p.same_room && <Chip size="small" variant="outlined" label="ห้องเดียวกัน" />}
                                        <Typography variant="caption" color="text.secondary">
                                            คะแนนความน่าสงสัย {p.score}
                                        </Typography>
                                    </Stack>
                                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                                        <PersonLabel p={p.a} />
                                        <CompareArrowsIcon color="action" sx={{ flexShrink: 0 }} />
                                        <PersonLabel p={p.b} />
                                    </Stack>
                                    <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                                        <Typography variant="body2">
                                            ผิดเหมือนกัน <b>{p.same_wrong}</b> จาก {p.both_wrong} ข้อที่ผิดทั้งคู่
                                            <Typography component="span" variant="caption" color="text.secondary">
                                                {' '}
                                                (บังเอิญควรได้ ~{p.expected_same_wrong})
                                            </Typography>
                                        </Typography>
                                        {p.chance !== null && p.chance > 0 && (
                                            <Typography variant="body2">
                                                โอกาสเกิดโดยบังเอิญ{' '}
                                                <b>~1 ใน {Math.round(1 / p.chance).toLocaleString('th-TH')}</b>
                                            </Typography>
                                        )}
                                        {p.identical_text > 0 && (
                                            <Typography variant="body2">
                                                ข้อเขียนเหมือนกัน <b>{p.identical_text}</b> ข้อ
                                            </Typography>
                                        )}
                                        {p.near_time > 0 && (
                                            <Typography variant="body2">
                                                ตอบเวลาไล่เลี่ยกัน <b>{p.near_time}</b> ข้อ
                                            </Typography>
                                        )}
                                        <Typography variant="body2" color="text.secondary">
                                            ตอบตรงกัน {p.agree}/{p.common_answered} ข้อ ({Math.round(p.agree_ratio * 100)}%)
                                        </Typography>
                                    </Stack>
                                </Stack>
                            </AccordionSummary>
                            <AccordionDetails sx={{ pt: 0 }}>
                                <TableContainer>
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell>ข้อ</TableCell>
                                                <TableCell>คำถาม</TableCell>
                                                <TableCell>{p.a.name}</TableCell>
                                                <TableCell>{p.b.name}</TableCell>
                                                <TableCell>สัญญาณ</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {p.evidence.map((e) => (
                                                <TableRow key={e.order}>
                                                    <TableCell>{e.order}</TableCell>
                                                    <TableCell sx={{ maxWidth: 260 }}>{e.question}</TableCell>
                                                    <TableCell sx={{ maxWidth: 200, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{e.a_answer}</TableCell>
                                                    <TableCell sx={{ maxWidth: 200, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{e.b_answer}</TableCell>
                                                    <TableCell>
                                                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                                                            {e.kinds.map((k) => (
                                                                <Chip key={k} size="small" color={KIND_LABEL[k].color} variant="outlined" label={KIND_LABEL[k].label} />
                                                            ))}
                                                            {e.time_diff !== null && (
                                                                <Typography variant="caption" color="text.secondary">
                                                                    ห่างกัน {e.time_diff} วินาที
                                                                </Typography>
                                                            )}
                                                        </Stack>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </AccordionDetails>
                        </Accordion>
                    ))}
                </Stack>
            )}
        </AuthLayout>
    );
}
