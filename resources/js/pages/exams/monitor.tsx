import { AudienceAlert } from "@/components/exams/ExamAudience";
import { useEffect, useRef, useState, useMemo, forwardRef } from "react";
import {
    Alert,
    Box,
    Typography,
    Chip,
    Button,
    LinearProgress,
    Stack,
    Card,
    Divider,
    Paper,
    DialogContent,
    DialogTitle,
    DialogActions,
    ListItemText,
    List,
    ListItem,
    Dialog,
    InputAdornment,
    TextField,
    IconButton,
    useMediaQuery,
    useTheme,
    alpha,
    Slide,
    Collapse,
    Tooltip,
    Skeleton,
    Avatar,
    ListItemIcon,
    CircularProgress,
    FormControlLabel,
    Checkbox,
    MenuItem,
} from '@mui/material';

import { DataGrid } from "@mui/x-data-grid";

import {
    CheckCircle,
    HighlightOff,
    PauseCircle,
    School,
    PlayCircle,
    Report,
    Monitor as MonitorIcon,
    Delete as DeleteIcon,
    Search as SearchIcon,
    Download,
    Close as CloseIcon,
    Warning as WarningIcon,
    ExpandMore as ExpandMoreIcon,
    Person as PersonIcon,
    Block as BlockIcon,
    CheckCircleOutline as AllowIcon,
    History as HistoryIcon,
    Refresh as RefreshIcon,
} from '@mui/icons-material';

import Echo from "@/lib/echo";
import { Link, router } from "@inertiajs/react";
import AuthLayout from '@/layouts/AuthLayout';
import { allowCheat } from '@/actions/App/Http/Controllers/ExamController';
import { banCheat } from '@/actions/App/Http/Controllers/ExamController';
import { kick } from "@/actions/App/Http/Controllers/ExamController";
import ExportDialog from '@/components/exams/ExportDialog';
import RemainingTime from '@/components/exams/RemainingTime';
import { releaseResults, hideResults, updateTimeLimit } from '@/actions/App/Http/Controllers/ExamController';
import TimeLimitDialog from '@/components/exams/TimeLimitDialog';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import PublishIcon from '@mui/icons-material/Publish';
import RateReviewIcon from '@mui/icons-material/RateReview';
import { index as gradingIndex } from '@/actions/App/Http/Controllers/GradingController';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import AlarmAddIcon from '@mui/icons-material/AlarmAdd';
import ReplayIcon from '@mui/icons-material/Replay';

/** ป้ายรอบสอบแก้ (รอบแรกไม่แสดง) */
function AttemptChip({ row }: { row: any }) {
    if (!row.attempt || row.attempt <= 1) return null;
    return <Chip size="small" color="secondary" variant="outlined" label={row.attempt_label} sx={{ fontWeight: 600, height: 22 }} />;
}

/** ผลผ่าน/ไม่ผ่านจากคะแนนที่ใช้ (รวมสอบแก้) */
function PassChip({ row }: { row: any }) {
    if (row.passed === null || row.passed === undefined) return null;
    return (
        <Chip
            size="small"
            color={row.passed ? 'success' : 'error'}
            label={`${row.passed ? 'ผ่าน' : 'ไม่ผ่าน'} (${row.effective_score ?? '-'})`}
            sx={{ fontWeight: 600 }}
        />
    );
}

const SlideTransition = forwardRef(function Transition(props, ref) {
    return <Slide direction="up" ref={ref} {...props} />;
});

function ParticipantCard({ row, exam, onAction, onViewCheat }) {
    const theme = useTheme();
    const [expanded, setExpanded] = useState(false);
    const total = exam.form.questions_count;
    const progress = Math.round((row.answered_count / total) * 100);

    return (
        <Card
            elevation={0}
            sx={{
                mb: 2,
                borderRadius: 3,
                border: `1px solid ${alpha(theme.palette.divider, 0.8)}`,
                overflow: 'hidden',
                transition: 'all 0.2s ease',
                '&:hover': {
                    borderColor: theme.palette.primary.main,
                    boxShadow: `0 4px 20px ${alpha(theme.palette.primary.main, 0.15)}`,
                },
            }}
        >

            <Box
                sx={{
                    p: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    bgcolor: alpha(theme.palette.grey[500], 0.04),
                }}
            >
                <Avatar
                    sx={{
                        bgcolor: alpha(statusColorValue(row.status, theme), 0.15),
                        color: statusColorValue(row.status, theme),
                        width: 44,
                        height: 44,
                    }}
                >
                    {statusIcon(row.status)}
                </Avatar>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                        variant="subtitle1"
                        fontWeight={600}
                        noWrap
                    >
                        {row.name}
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="caption" color="text.secondary">
                            {row.number}
                        </Typography>
                        {row.room && (
                            <>
                                <Typography variant="caption" color="text.disabled">•</Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {row.room}
                                </Typography>
                            </>
                        )}
                    </Stack>
                </Box>

                <IconButton
                    size="small"
                    onClick={() => setExpanded(!expanded)}
                    sx={{
                        transition: 'transform 0.2s',
                        transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                >
                    <ExpandMoreIcon />
                </IconButton>
            </Box>


            <Box sx={{ px: 2, py: 1.5 }}>
                <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
                    <Chip
                        size="small"
                        icon={statusIcon(row.status)}
                        label={statusLabel(row.status)}
                        color={statusColor(row.status)}
                        sx={{ fontWeight: 600 }}
                    />
                    <Chip
                        size="small"
                        label={`${row.score ?? '--'} คะแนน`}
                        color="primary"
                        variant="outlined"
                        sx={{ fontWeight: 600 }}
                    />
                    <AttemptChip row={row} />
                    <PassChip row={row} />
                    {row.cheat_count > 0 && (
                        <Chip
                            size="small"
                            icon={<WarningIcon sx={{ fontSize: 16 }} />}
                            label={`โกง ${row.cheat_count} ครั้ง`}
                            color="error"
                            variant="outlined"
                            onClick={() => onViewCheat(row)}
                            sx={{ fontWeight: 600, cursor: 'pointer' }}
                        />
                    )}
                </Stack>


                <Box>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">
                            ความคืบหน้า
                        </Typography>
                        <Typography variant="caption" fontWeight={600}>
                            {row.answered_count}/{total} ({progress}%)
                        </Typography>
                    </Stack>
                    <LinearProgress
                        variant="determinate"
                        value={progress}
                        sx={{
                            height: 6,
                            borderRadius: 3,
                            bgcolor: alpha(theme.palette.primary.main, 0.1),
                        }}
                    />
                </Box>
            </Box>

            {/* Expanded Content */}
            <Collapse in={expanded}>
                <Divider />
                <Box sx={{ p: 2, bgcolor: alpha(theme.palette.grey[500], 0.02) }}>
                    {/* Stats Grid */}
                    <Stack
                        direction="row"
                        spacing={2}
                        sx={{ mb: 2 }}
                    >
                        <Box
                            sx={{
                                flex: 1,
                                textAlign: 'center',
                                p: 1.5,
                                borderRadius: 2,
                                bgcolor: alpha(theme.palette.success.main, 0.1),
                            }}
                        >
                            <CheckCircle sx={{ color: 'success.main', fontSize: 20, mb: 0.5 }} />
                            <Typography variant="h6" fontWeight={700} color="success.main">
                                {row.correct ?? '-'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                ถูก
                            </Typography>
                        </Box>
                        <Box
                            sx={{
                                flex: 1,
                                textAlign: 'center',
                                p: 1.5,
                                borderRadius: 2,
                                bgcolor: alpha(theme.palette.error.main, 0.1),
                            }}
                        >
                            <HighlightOff sx={{ color: 'error.main', fontSize: 20, mb: 0.5 }} />
                            <Typography variant="h6" fontWeight={700} color="error.main">
                                {row.wrong ?? '-'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                ผิด
                            </Typography>
                        </Box>
                    </Stack>

                    {/* Action Buttons */}
                    <Stack spacing={1}>
                        {(row.status === "started" || row.status === "paused") && (
                            <RemainingTime deadline={row.deadline} status={row.status} />
                        )}
                        <Button
                            fullWidth
                            variant="contained"
                            color="error"
                            startIcon={<DeleteIcon />}
                            onClick={() => onAction("kick", row)}
                            sx={{ borderRadius: 2 }}
                        >
                            ปลดออกจากการสอบ
                        </Button>

                        {(row.status === "paused" || (row.status === "started" && row.cheat_count > 0)) && (
                            <Stack direction="row" spacing={1}>
                                {/* อนุญาต: เฉพาะคนที่ถูกพักไว้ก่อนเปลี่ยนเป็นบันทึกอย่างเดียว */}
                                {row.status === "paused" && (
                                    <Button
                                        fullWidth
                                        variant="outlined"
                                        color="success"
                                        startIcon={<AllowIcon />}
                                        onClick={() => onAction("allow", row)}
                                        sx={{ borderRadius: 2 }}
                                    >
                                        อนุญาต
                                    </Button>
                                )}
                                <Button
                                    fullWidth
                                    variant="outlined"
                                    color="warning"
                                    startIcon={<BlockIcon />}
                                    onClick={() => onAction("block", row)}
                                    sx={{ borderRadius: 2 }}
                                >
                                    บล็อก
                                </Button>
                            </Stack>
                        )}

                        {row.cheat_count > 0 && (
                            <Button
                                fullWidth
                                variant="text"
                                color="inherit"
                                startIcon={<HistoryIcon />}
                                onClick={() => onViewCheat(row)}
                                sx={{ borderRadius: 2 }}
                            >
                                ดูประวัติการโกง
                            </Button>
                        )}
                    </Stack>
                </Box>
            </Collapse>
        </Card>
    );
}

const SORT_OPTIONS = [
    { value: 'number:asc', label: 'รหัสนักเรียน น้อย → มาก' },
    { value: 'number:desc', label: 'รหัสนักเรียน มาก → น้อย' },
    { value: 'name:asc', label: 'ชื่อ ก → ฮ' },
    { value: 'name:desc', label: 'ชื่อ ฮ → ก' },
    { value: 'room:asc', label: 'ชั้น/ห้อง น้อย → มาก' },
    { value: 'room:desc', label: 'ชั้น/ห้อง มาก → น้อย' },
    { value: 'score:desc', label: 'คะแนน มาก → น้อย' },
    { value: 'score:asc', label: 'คะแนน น้อย → มาก' },
    { value: 'cheat_count:desc', label: 'จำนวนครั้งที่โกง มาก → น้อย' },
];

export default function Monitor({ exam, participants, filters, timeSettings, resultSettings, retakeSettings, audience }: any) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const isSmall = useMediaQuery(theme.breakpoints.down('sm'));

    const [rows, setRows] = useState(participants);
    const [searchTerm, setSearchTerm] = useState(filters?.search || '');
    const [cheatModalOpen, setCheatModalOpen] = useState(false);
    const [cheatHistory, setCheatHistory] = useState([]);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [exportDialogOpen, setExportDialogOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    // เวลาของ server เทียบกับเครื่องนี้ สำหรับนับเวลาที่เหลือ
    const clockOffset = useMemo(
        () => (timeSettings?.server_now ? Date.parse(timeSettings.server_now) - Date.now() : 0),
        [timeSettings?.server_now]
    );
    const [timeLimitOpen, setTimeLimitOpen] = useState(false);
    const [timeLimitLoading, setTimeLimitLoading] = useState(false);
    const [timeLimitError, setTimeLimitError] = useState<string | null>(null);

    function openTimeLimit() {
        setTimeLimitError(null);
        setTimeLimitOpen(true);
    }

    function submitTimeLimit(minutes: number) {
        setTimeLimitLoading(true);
        setTimeLimitError(null);
        router.post(updateTimeLimit(exam.id).url, { minutes }, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => setTimeLimitOpen(false),
            onError: (errors: any) => setTimeLimitError(errors?.minutes || 'ตั้งเวลาสอบไม่สำเร็จ'),
            onFinish: () => setTimeLimitLoading(false),
        });
    }

    // ===== เผยแพร่ผลสอบ / เฉลย =====
    const resultsReleased = !!resultSettings?.released_at;
    const [releaseOpen, setReleaseOpen] = useState(false);
    const [releaseLoading, setReleaseLoading] = useState(false);
    const [releaseError, setReleaseError] = useState<string | null>(null);
    const [showAnswers, setShowAnswers] = useState(true);

    // เปิดหน้าต่างเผยแพร่: ติ๊กแสดงเฉลยไว้ก่อนทุกครั้ง อาจารย์เอาออกเองได้
    useEffect(() => {
        if (releaseOpen) setShowAnswers(true);
    }, [releaseOpen]);

    function submitRelease() {
        setReleaseLoading(true);
        setReleaseError(null);
        router.post(
            resultsReleased ? hideResults(exam.id).url : releaseResults(exam.id).url,
            resultsReleased ? {} : { show_answers: showAnswers },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: (page: any) => {
                    const err = page?.props?.errors?.release;
                    if (err) {
                        setReleaseError(err);
                        return;
                    }
                    setReleaseOpen(false);
                },
                onError: (errors: any) => setReleaseError(errors?.release || 'ดำเนินการไม่สำเร็จ'),
                onFinish: () => setReleaseLoading(false),
            }
        );
    }

    function handleCardAction(type: string, row: any) {
        openConfirm(type, row);
    }
    const [confirmAction, setConfirmAction] = useState<null | {
        type: "kick" | "allow" | "block";
        student: any;
    }>(null);
    const [resetAnswers, setResetAnswers] = useState(false);

    const [paginationModel, setPaginationModel] = useState({
        page: (participants?.current_page || 1) - 1,
        pageSize: participants?.per_page || 10,
    });

    const [sort, setSort] = useState({
        field: filters?.sort || 'number',
        direction: filters?.direction || 'asc',
    });
    // กันไม่ให้ polling 3 วินาทียกเลิกคำขอที่ครูเพิ่งกด (Inertia ยกเลิก visit เก่าเมื่อมี visit ใหม่)
    const visitingRef = useRef(false);
    // ตัวกรอง "เฉพาะคนที่ไม่ผ่าน" (มีเมื่อแบบทดสอบตั้งเกณฑ์ผ่าน)
    const [resultFilter, setResultFilter] = useState<string | null>(filters?.result ?? null);
    const resultFilterRef = useRef(resultFilter);
    resultFilterRef.current = resultFilter;

    function visitMonitor(params: { page: number; pageSize: number; sort: { field: string; direction: string } }) {
        setLoading(true);
        visitingRef.current = true;
        router.get(
            `/exams/${exam.id}/monitor`,
            {
                page: params.page + 1,
                perPage: params.pageSize,
                search: searchTerm,
                sort: params.sort.field,
                direction: params.sort.direction,
                ...(resultFilterRef.current ? { result: resultFilterRef.current } : {}),
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onSuccess: (page: any) => {
                    setRows(page.props.participants);
                    setPaginationModel({ page: params.page, pageSize: params.pageSize });
                },
                onFinish: () => {
                    visitingRef.current = false;
                    setLoading(false);
                },
            }
        );
    }

    useEffect(() => {
        setLoading(true);
        const timer = setTimeout(() => {
            visitMonitor({ page: 0, pageSize: paginationModel.pageSize, sort });
        }, 500);

        return () => clearTimeout(timer);
    }, [searchTerm]);

    const handlePaginationChange = (newModel) => {
        setPaginationModel(newModel);
        visitMonitor({ page: newModel.page, pageSize: newModel.pageSize, sort });
    };

    // เปลี่ยนการเรียงแล้วกลับไปหน้าแรก
    const handleSortChange = (field: string, direction: string) => {
        const next = { field, direction };
        setSort(next);
        visitMonitor({ page: 0, pageSize: paginationModel.pageSize, sort: next });
    };

    const sortValue = `${sort.field}:${sort.direction}`;

    const toggleFailedFilter = () => {
        resultFilterRef.current = resultFilter ? null : 'failed';
        setResultFilter(resultFilterRef.current);
        visitMonitor({ page: 0, pageSize: paginationModel.pageSize, sort });
    };

    // ===== สอบแก้ =====
    const [retakeDialogOpen, setRetakeDialogOpen] = useState(false);
    const [retakeLoading, setRetakeLoading] = useState(false);
    function submitRetake() {
        setRetakeLoading(true);
        router.post(`/exams/${exam.id}/retake/${retakeSettings?.open ? 'close' : 'open'}`, {}, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => setRetakeDialogOpen(false),
            onFinish: () => setRetakeLoading(false),
        });
    }

    function openCheatHistory(row) {
        router.get(
            `/exams/${exam.id}/cheat-history/${row.id}`,
            {},
            {
                preserveScroll: true,
                preserveState: true,
                only: ['cheatHistory', 'selectedStudent'],
                onSuccess: (page) => {
                    setCheatHistory(page.props.cheatHistory);
                    setSelectedStudent(page.props.selectedStudent);
                    setCheatModalOpen(true);
                }
            }
        );
    }

    useEffect(() => {
        // 1. WebSocket Real-time listener
        try {
            Echo.private(`exam.${exam.id}`)
                .listen(".ParticipantUpdated", (e: any) => {
                    const p = e.participant;
                    setRows((prev: any) => {
                        const exists = prev.data.find((s: any) => s.id === p.id);
                        return {
                            ...prev,
                            data: exists
                                ? prev.data.map((s: any) => (s.id === p.id ? { ...s, ...p } : s))
                                : [p, ...prev.data],
                        };
                    });
                })
                .listen(".ParticipantCheated", (e: any) => {
                    const p = e.participant;
                    setRows((prev: any) => {
                        const exists = prev.data.find((s: any) => s.id === p.id);
                        return {
                            ...prev,
                            data: exists
                                ? prev.data.map((s: any) => (s.id === p.id ? { ...s, ...p } : s))
                                : [p, ...prev.data],
                        };
                    });
                });
        } catch (err) {
            console.error("Echo connection error:", err);
        }

        // 2. Smart Polling Fallback ทุก 3 วินาที เพื่อให้หน้าจอคุมสอบอัปเดตตลอดเวลา 100% แม้ WebSocket หลุดหรือไม่ทำงาน
        const pollInterval = setInterval(() => {
            if (visitingRef.current) return;

            router.reload({
                only: ["participants", "resultSettings", "retakeSettings"],
                preserveScroll: true,
                preserveState: true,
                onSuccess: (page: any) => {
                    if (page?.props?.participants) {
                        setRows(page.props.participants);
                    }
                },
            });
        }, 3000);

        return () => {
            clearInterval(pollInterval);
            try {
                Echo.leave(`exam.${exam.id}`);
            } catch {
                // WebSocket ไม่ได้เชื่อมต่อ: ไม่มีอะไรต้องปิด
            }
        };
    }, [exam.id]);

    function openConfirm(type, student) {
        // ต้องติ๊กใหม่ทุกครั้ง กันการลบคำตอบของนักเรียนโดยไม่ตั้งใจ
        setResetAnswers(false);
        setConfirmAction({ type, student });
        setConfirmOpen(true);
    }

    function closeConfirm() {
        if (!actionLoading) {
            setConfirmOpen(false);
            setConfirmAction(null);
        }
    }

    function handleConfirm() {
        if (!confirmAction) return;

        const { type, student } = confirmAction;
        setActionLoading(true);

        if (type === "kick") {
            router.post(
                kick([exam.id, student.id]).url,
                {},
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        setRows(prev => ({
                            ...prev,
                            data: prev.data.filter(r => r.id !== student.id),
                            total: prev.total - 1,
                        }));
                        setActionLoading(false);
                        closeConfirm();
                    },
                    onError: () => setActionLoading(false),
                }
            );
            return;
        }

        if (type === "allow") {
            router.post(allowCheat([exam.id, student.id]).url, {
                reset_answers: resetAnswers,
            }, {
                onFinish: () => {
                    setActionLoading(false);
                    closeConfirm();
                },
            });
            return;
        }

        if (type === "block") {
            router.post(banCheat([exam.id, student.id]).url, {}, {
                onFinish: () => {
                    setActionLoading(false);
                    closeConfirm();
                },
            });
            return;
        }
    }

    const columns = useMemo(() => [
        {
            field: "number",
            headerName: "รหัสนักเรียน",
            width: 130,
            align: "center",
            headerAlign: "center",
            filterable: false,
        },
        {
            field: "name",
            headerName: "ชื่อ - สกุล",
            flex: 1,
            minWidth: 180,
            filterable: false,
            renderCell: ({ row }) => (
                <Stack direction="row" spacing={1} alignItems="center" sx={{ height: '100%', minWidth: 0 }}>
                    <Typography variant="body2" noWrap>{row.name}</Typography>
                    <AttemptChip row={row} />
                </Stack>
            ),
        },
        {
            field: "room",
            headerName: "ชั้น/ห้อง",
            width: 120,
            align: "center",
            headerAlign: "center",
            filterable: false,
        },
        {
            field: "status",
            headerName: "สถานะ",
            width: 150,
            filterable: false,
            sortable: false,
            renderCell: ({ row }) => (
                <Chip
                    size="small"
                    icon={statusIcon(row.status)}
                    label={statusLabel(row.status)}
                    color={statusColor(row.status)}
                    sx={{ fontWeight: 600 }}
                />
            ),
        },
        {
            field: "deadline",
            headerName: "เวลาที่เหลือ",
            width: 150,
            filterable: false,
            sortable: false,
            renderCell: ({ row }) => (
                <RemainingTime
                    deadline={row.deadline}
                    status={row.status}
                    clockOffset={clockOffset}
                />
            ),
        },
        {
            field: "score",
            headerName: "คะแนน",
            width: 80,
            align: "center",
            headerAlign: "center",
            filterable: false,
            renderCell: ({ row }) => (
                <Typography fontWeight={700} color="primary">
                    {row.score ?? "-"}
                </Typography>
            ),
        },
        ...(retakeSettings?.enabled ? [{
            field: "passed",
            headerName: "ผล (คะแนนที่ใช้)",
            width: 150,
            align: "center",
            headerAlign: "center",
            filterable: false,
            sortable: false,
            renderCell: ({ row }) => <PassChip row={row} />,
        }] : []),
        {
            field: "correct",
            headerName: "ถูก",
            width: 70,
            align: "center",
            headerAlign: "center",
            filterable: false,
            renderCell: ({ row }) => (
                <Chip
                    size="small"
                    icon={<CheckCircle sx={{ fontSize: 16 }} />}
                    label={row.correct ?? "-"}
                    color="success"
                    variant="outlined"
                />
            ),
        },
        {
            field: "wrong",
            headerName: "ผิด",
            width: 70,
            align: "center",
            headerAlign: "center",
            filterable: false,
            renderCell: ({ row }) => (
                <Chip
                    size="small"
                    icon={<HighlightOff sx={{ fontSize: 16 }} />}
                    label={row.wrong ?? "-"}
                    color="error"
                    variant="outlined"
                />
            ),
        },
        {
            field: "progress",
            headerName: "ความคืบหน้า",
            flex: 1,
            minWidth: 180,
            filterable: false,
            sortable: false,
            renderCell: ({ row }) => {
                const total = exam.form.questions_count;
                const v = Math.round((row.answered_count / total) * 100);

                return (
                    <Box sx={{ width: "100%", pr: 1 }}>
                        <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                            <Typography variant="caption" color="text.secondary">
                                {row.answered_count}/{total}
                            </Typography>
                            <Typography variant="caption" fontWeight={600}>
                                {v}%
                            </Typography>
                        </Stack>
                        <LinearProgress
                            variant="determinate"
                            value={v}
                            sx={{
                                height: 6,
                                borderRadius: 3,
                                bgcolor: alpha(theme.palette.primary.main, 0.1),
                            }}
                        />
                    </Box>
                );
            },
        },
        {
            field: "cheat_count",
            headerName: "โกง",
            width: 100,
            align: "center",
            headerAlign: "center",
            filterable: false,
            renderCell: ({ row }) => (
                <Button
                    variant={row.cheat_count > 0 ? "contained" : "outlined"}
                    color="error"
                    size="small"
                    onClick={() => openCheatHistory(row)}
                    sx={{
                        minWidth: 70,
                        borderRadius: 2,
                        fontWeight: 600,
                    }}
                >
                    {row.cheat_count ?? 0}
                </Button>
            )
        },
        {
            field: "actions",
            headerName: "จัดการ",
            width: 220,
            sortable: false,
            filterable: false,
            renderCell: ({ row }) => (
                <Stack direction="row" spacing={0.5}>
                    <Tooltip title="ปลดออก">
                        <IconButton
                            size="small"
                            color="error"
                            onClick={() => openConfirm("kick", row)}
                            sx={{
                                bgcolor: alpha(theme.palette.error.main, 0.1),
                                '&:hover': {
                                    bgcolor: alpha(theme.palette.error.main, 0.2),
                                },
                            }}
                        >
                            <DeleteIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>

                    {(row.status === "paused" || (row.status === "started" && row.cheat_count > 0)) && (
                        <>
                            {row.status === "paused" && (
                                <Tooltip title="อนุญาตสอบต่อ">
                                    <IconButton
                                        size="small"
                                        color="success"
                                        onClick={() => openConfirm("allow", row)}
                                        sx={{
                                            bgcolor: alpha(theme.palette.success.main, 0.1),
                                            '&:hover': {
                                                bgcolor: alpha(theme.palette.success.main, 0.2),
                                            },
                                        }}
                                    >
                                        <AllowIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            )}
                            <Tooltip title="บล็อก (ระงับการสอบ)">
                                <IconButton
                                    size="small"
                                    color="warning"
                                    onClick={() => openConfirm("block", row)}
                                    sx={{
                                        bgcolor: alpha(theme.palette.warning.main, 0.1),
                                        '&:hover': {
                                            bgcolor: alpha(theme.palette.warning.main, 0.2),
                                        },
                                    }}
                                >
                                    <BlockIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        </>
                    )}
                </Stack>
            ),
        },
    ], [theme, clockOffset, retakeSettings?.enabled]);

    return (
        <AuthLayout mode={1}>
            <AudienceAlert audience={audience} formId={exam.form_id} />

            {/* HEADER */}
            <Card
                elevation={0}
                sx={{
                    mb: 3,
                    p: { xs: 2, md: 3 },
                    borderRadius: 3,
                    background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.08)} 0%, ${alpha(theme.palette.primary.light, 0.04)} 100%)`,
                    border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`,
                }}
            >
                {/* แถวบน: ชื่อหน้า + สถานะ */}
                <Stack
                    direction={{ xs: "column", md: "row" }}
                    spacing={{ xs: 1.5, md: 2 }}
                    alignItems={{ xs: "flex-start", md: "center" }}
                >
                    <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1, minWidth: 0, width: '100%' }}>
                        <Avatar
                            sx={{
                                width: { xs: 48, md: 56 },
                                height: { xs: 48, md: 56 },
                                bgcolor: alpha(theme.palette.primary.main, 0.15),
                                color: 'primary.main',
                                flexShrink: 0,
                            }}
                        >
                            <MonitorIcon sx={{ fontSize: { xs: 24, md: 28 } }} />
                        </Avatar>

                        <Box sx={{ minWidth: 0 }}>
                            <Typography
                                variant="h5"
                                fontWeight={700}
                                sx={{ fontSize: { xs: '1.25rem', md: '1.5rem' } }}
                                noWrap
                            >
                                หน้าคุมสอบ
                            </Typography>
                            <Typography variant="body2" color="text.secondary" noWrap>
                                {exam.form.title} ({exam.title})
                            </Typography>
                        </Box>
                    </Stack>

                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ flexShrink: 0 }}>
                        <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            icon={<Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "success.main", ml: 1, animation: "pulse 1.5s infinite" }} />}
                            label="อัปเดตสดอัตโนมัติ"
                            sx={{ fontWeight: 600, bgcolor: "rgba(46, 125, 50, 0.06)" }}
                        />
                        <Chip
                            size="small"
                            color="warning"
                            variant="outlined"
                            icon={<AlarmAddIcon sx={{ fontSize: 16 }} />}
                            label={`เวลาสอบ ${timeSettings?.time_limit_minutes ?? 60} นาที`}
                            onClick={openTimeLimit}
                            sx={{ fontWeight: 600 }}
                        />
                        <Tooltip title="รีเฟรชข้อมูลทันที">
                            <IconButton
                                size="small"
                                onClick={() => {
                                    router.reload({
                                        only: ["participants", "resultSettings", "retakeSettings"],
                                        preserveScroll: true,
                                        preserveState: true,
                                        onSuccess: (page: any) => {
                                            if (page?.props?.participants) {
                                                setRows(page.props.participants);
                                            }
                                        },
                                    });
                                }}
                                sx={{ border: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper' }}
                            >
                                <RefreshIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                </Stack>

                <Divider sx={{ my: { xs: 2, md: 2.5 }, borderColor: alpha(theme.palette.primary.main, 0.12) }} />

                {/* แถวล่าง: แถบเครื่องมือ (มือถือ = ตาราง 2 คอลัมน์, จอใหญ่ = เครื่องมือซ้าย / ปุ่มหลักขวา) */}
                <Box
                    sx={{
                        display: { xs: 'grid', md: 'flex' },
                        gridTemplateColumns: { xs: '1fr 1fr' },
                        flexWrap: { md: 'wrap' },
                        alignItems: 'center',
                        gap: 1.25,
                        '& .MuiButton-root': {
                            borderRadius: 2,
                            whiteSpace: 'nowrap',
                            minHeight: 40,
                            px: 2,
                            boxShadow: 'none',
                            justifyContent: { xs: 'flex-start', md: 'center' },
                        },
                    }}
                >
                    {resultSettings?.has_answer_questions && (
                        <Button
                            component={Link}
                            href={gradingIndex(exam.id).url}
                            variant="outlined"
                            startIcon={<RateReviewIcon />}
                            endIcon={
                                (resultSettings?.pending_grading_count ?? 0) > 0 ? (
                                    <Chip
                                        size="small"
                                        color="warning"
                                        label={resultSettings.pending_grading_count}
                                        sx={{ height: 20, fontWeight: 700, '& .MuiChip-label': { px: 0.75 } }}
                                    />
                                ) : undefined
                            }
                        >
                            ตรวจข้อเขียน
                        </Button>
                    )}

                    <Button
                        variant="outlined"
                        startIcon={<TimerOutlinedIcon />}
                        onClick={openTimeLimit}
                    >
                        ตั้งเวลาสอบ
                    </Button>

                    {retakeSettings?.enabled && (
                        <>
                            <Button
                                variant={retakeSettings.open ? 'contained' : 'outlined'}
                                color={retakeSettings.open ? 'secondary' : 'primary'}
                                startIcon={<ReplayIcon />}
                                onClick={() => setRetakeDialogOpen(true)}
                            >
                                {retakeSettings.open ? 'ปิดสอบแก้' : 'เปิดสอบแก้'}
                            </Button>
                            <Button
                                variant={resultFilter ? 'contained' : 'outlined'}
                                color="error"
                                onClick={toggleFailedFilter}
                            >
                                {resultFilter ? 'แสดงทุกคน' : `ไม่ผ่าน ${retakeSettings.failed_count} คน`}
                            </Button>
                        </>
                    )}

                    {/* ดันปุ่มหลักไปชิดขวาบนจอใหญ่ */}
                    <Box sx={{ display: { xs: 'none', md: 'block' }, flex: 1 }} />

                    <Tooltip
                        title={
                            resultsReleased
                                ? 'นักเรียนเห็นผลสอบแล้ว และระบบปิดรับผู้เข้าสอบใหม่'
                                : 'ให้นักเรียนเห็นคะแนน/เฉลยตามที่ตั้งค่าไว้ และปิดรับผู้เข้าสอบใหม่'
                        }
                    >
                        <Button
                            variant={resultsReleased ? "outlined" : "contained"}
                            color={resultsReleased ? "inherit" : "success"}
                            startIcon={resultsReleased ? <VisibilityOffIcon /> : <PublishIcon />}
                            onClick={() => {
                                setReleaseError(null);
                                setReleaseOpen(true);
                            }}
                        >
                            {resultsReleased ? 'ยกเลิกเผยแพร่' : 'เผยแพร่ผลสอบ'}
                        </Button>
                    </Tooltip>

                    <Button
                        variant="contained"
                        startIcon={<Download />}
                        onClick={() => setExportDialogOpen(true)}
                        sx={{ gridColumn: { xs: '1 / -1' } }}
                    >
                        ส่งออกข้อมูล
                    </Button>
                </Box>
            </Card>

            <Dialog open={releaseOpen} onClose={() => !releaseLoading && setReleaseOpen(false)} fullWidth maxWidth="xs">
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {resultsReleased ? <VisibilityOffIcon color="action" /> : <PublishIcon color="success" />}
                    {resultsReleased ? 'ยกเลิกการเผยแพร่ผลสอบ' : 'เผยแพร่ผลสอบ'}
                </DialogTitle>
                <DialogContent dividers>
                    {resultsReleased ? (
                        <Typography variant="body2">
                            นักเรียนจะไม่เห็นเฉลย (และคะแนน ถ้าตั้งไว้ว่าไม่แสดงทันที) อีกต่อไป และระบบจะเปิดรับผู้เข้าสอบอีกครั้ง
                            <br />
                            <b>หมายเหตุ:</b> นักเรียนที่เห็นเฉลยไปแล้วอาจบันทึกไว้ก่อนหน้านี้
                        </Typography>
                    ) : (
                        <Stack spacing={1.5}>
                            <Typography variant="body2">หลังเผยแพร่ นักเรียนที่ส่งข้อสอบแล้วจะเห็น:</Typography>
                            <Box component="ul" sx={{ m: 0, pl: 3 }}>
                                <li>
                                    <Typography variant="body2">
                                        คะแนน {resultSettings?.show_score_immediately ? '(แสดงอยู่แล้วตั้งแต่ส่ง)' : ''}
                                    </Typography>
                                </li>
                            </Box>
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={showAnswers}
                                        onChange={(e) => setShowAnswers(e.target.checked)}
                                    />
                                }
                                label={
                                    <Typography variant="body2" fontWeight={600}>
                                        แสดงเฉลยและข้อที่ตอบผิดให้นักเรียนด้วย
                                    </Typography>
                                }
                            />
                            <Alert severity="warning" variant="outlined">
                                ระบบจะ <b>ปิดรับผู้เข้าสอบใหม่</b> และผู้ที่ยังไม่ได้เริ่มสอบจะเริ่มไม่ได้
                            </Alert>
                            {(resultSettings?.pending_grading_count ?? 0) > 0 && (
                                <Alert severity="info" variant="outlined">
                                    ยังมีคำตอบข้อเขียนที่รอตรวจ {resultSettings.pending_grading_count} คำตอบ (ตอนนี้นับเป็น 0 คะแนน)
                                    แนะนำให้ตรวจให้ครบก่อนเผยแพร่
                                </Alert>
                            )}
                            {(resultSettings?.in_progress_count ?? 0) > 0 && (
                                <Alert severity="error" variant="outlined">
                                    ยังมีผู้เข้าสอบที่กำลังทำข้อสอบอยู่ {resultSettings.in_progress_count} คน ต้องรอให้ส่งครบก่อนจึงจะเผยแพร่ได้
                                </Alert>
                            )}
                        </Stack>
                    )}
                    {releaseError && (
                        <Alert severity="error" sx={{ mt: 1.5 }}>
                            {releaseError}
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setReleaseOpen(false)} disabled={releaseLoading}>
                        ยกเลิก
                    </Button>
                    <Button
                        variant="contained"
                        color={resultsReleased ? 'inherit' : 'success'}
                        onClick={submitRelease}
                        disabled={releaseLoading || (!resultsReleased && (resultSettings?.in_progress_count ?? 0) > 0)}
                        startIcon={releaseLoading ? <CircularProgress size={16} color="inherit" /> : undefined}
                    >
                        {resultsReleased ? 'ยกเลิกเผยแพร่' : 'ยืนยันเผยแพร่'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog open={retakeDialogOpen} onClose={() => !retakeLoading && setRetakeDialogOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle>{retakeSettings?.open ? 'ปิดสอบแก้' : 'เปิดสอบแก้'}</DialogTitle>
                <DialogContent>
                    {retakeSettings?.open ? (
                        <Typography>
                            นักเรียนที่ยังไม่ได้กดเริ่มสอบแก้จะเข้าสอบแก้ไม่ได้ คนที่กำลังสอบแก้อยู่ทำต่อจนส่งได้ เปิดใหม่ได้ภายหลัง
                        </Typography>
                    ) : (
                        <Stack spacing={1.5}>
                            <Typography>
                                นักเรียนที่ได้ต่ำกว่า <b>{retakeSettings?.pass_score}</b> คะแนน ({retakeSettings?.failed_count ?? 0} คน)
                                จะเห็นปุ่ม "สอบแก้" และได้รับแจ้งเตือน สอบแก้ได้คนละ {retakeSettings?.max_retakes} ครั้ง
                            </Typography>
                            <Typography>
                                คะแนนสอบแก้คิดได้ไม่เกิน {retakeSettings?.pass_score} คะแนน ถ้าได้น้อยกว่ารอบแรกจะใช้คะแนนรอบแรก
                            </Typography>
                            <Alert severity="warning">
                                ระบบจะซ่อนเฉลยไว้ตลอดที่เปิดสอบแก้ เพราะสอบแก้ใช้ข้อสอบชุดเดิม
                            </Alert>
                            {(resultSettings?.pending_grading_count ?? 0) > 0 && (
                                <Alert severity="info">
                                    ยังมีข้อเขียนรอตรวจ {resultSettings.pending_grading_count} คำตอบ นักเรียนที่ยังตรวจไม่ครบจะสอบแก้ได้หลังตรวจเสร็จ
                                </Alert>
                            )}
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setRetakeDialogOpen(false)} disabled={retakeLoading}>ยกเลิก</Button>
                    <Button variant="contained" onClick={submitRetake} disabled={retakeLoading}>
                        {retakeSettings?.open ? 'ปิดสอบแก้' : 'เปิดสอบแก้'}
                    </Button>
                </DialogActions>
            </Dialog>

            <TimeLimitDialog
                open={timeLimitOpen}
                current={timeSettings?.time_limit_minutes ?? 60}
                min={timeSettings?.min_limit_minutes ?? 1}
                max={timeSettings?.max_limit_minutes ?? 600}
                inProgressCount={resultSettings?.in_progress_count ?? 0}
                loading={timeLimitLoading}
                error={timeLimitError}
                onClose={() => !timeLimitLoading && setTimeLimitOpen(false)}
                onConfirm={submitTimeLimit}
            />

            <ExportDialog
                open={exportDialogOpen}
                onClose={() => setExportDialogOpen(false)}
                examId={exam.id}
            />

            {/* SEARCH */}
            <Paper
                elevation={0}
                sx={{
                    p: 2,
                    mb: 3,
                    borderRadius: 3,
                    border: `1px solid ${theme.palette.divider}`,
                }}
            >
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                    select
                    label="เรียงตาม"
                    value={SORT_OPTIONS.some((o) => o.value === sortValue) ? sortValue : ''}
                    onChange={(e) => {
                        const [field, direction] = e.target.value.split(':');
                        handleSortChange(field, direction);
                    }}
                    sx={{ order: 2, minWidth: { sm: 240 }, flexShrink: 0 }}
                >
                    {SORT_OPTIONS.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                            {option.label}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    fullWidth
                    placeholder="ค้นหาด้วย ชื่อ-สกุล, รหัสประจำตัวนักเรียน หรือ ห้อง..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon color="action" />
                            </InputAdornment>
                        ),
                        endAdornment: loading && (
                            <InputAdornment position="end">
                                <CircularProgress size={20} />
                            </InputAdornment>
                        ),
                    }}
                    sx={{
                        '& .MuiOutlinedInput-root': {
                            borderRadius: 2,
                            bgcolor: alpha(theme.palette.grey[500], 0.04),
                            '&:hover': {
                                bgcolor: alpha(theme.palette.grey[500], 0.08),
                            },
                            '&.Mui-focused': {
                                bgcolor: 'background.paper',
                            },
                        },
                    }}
                />
                </Stack>

                {/* Quick Stats */}
                <Stack
                    direction="row"
                    spacing={1}
                    sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}
                >
                    <Chip
                        size="small"
                        label={`ทั้งหมด ${rows.total} คน`}
                        variant="outlined"
                    />
                    <Chip
                        size="small"
                        icon={<School sx={{ fontSize: 16 }} />}
                        label={`กำลังสอบ ${rows.data.filter(r => r.status === 'started').length}`}
                        color="primary"
                        variant="outlined"
                    />
                    {/* ตรวจพบการโกงแล้วนักเรียนสอบต่อได้ ครูดูจำนวนครั้งและประวัติจากคอลัมน์ "โกง" */}
                    <Chip
                        size="small"
                        icon={<WarningIcon sx={{ fontSize: 16 }} />}
                        label={`ตรวจพบการโกง ${rows.data.filter((r: any) => (r.cheat_count ?? 0) > 0).length} คน`}
                        color="error"
                        variant="outlined"
                        onClick={() => handleSortChange('cheat_count', 'desc')}
                    />
                    {rows.data.some((r: any) => r.status === 'paused') && (
                        <Chip
                            size="small"
                            icon={<PauseCircle sx={{ fontSize: 16 }} />}
                            label={`ถูกพัก ${rows.data.filter((r: any) => r.status === 'paused').length}`}
                            color="warning"
                            variant="outlined"
                        />
                    )}
                    <Chip
                        size="small"
                        icon={<CheckCircle sx={{ fontSize: 16 }} />}
                        label={`เสร็จสิ้น ${rows.data.filter(r => r.status === 'finished').length}`}
                        color="success"
                        variant="outlined"
                    />
                </Stack>
            </Paper>

            {isMobile ? (
                <Box>
                    {loading ? (
                        [...Array(3)].map((_, i) => (
                            <Card key={i} sx={{ mb: 2, p: 2, borderRadius: 3 }}>
                                <Stack direction="row" spacing={2} alignItems="center">
                                    <Skeleton variant="circular" width={44} height={44} />
                                    <Box sx={{ flex: 1 }}>
                                        <Skeleton width="60%" height={24} />
                                        <Skeleton width="40%" height={16} />
                                    </Box>
                                </Stack>
                                <Skeleton sx={{ mt: 2 }} height={32} />
                                <Skeleton sx={{ mt: 1 }} height={8} />
                            </Card>
                        ))
                    ) : rows.data.length === 0 ? (
                        <Paper
                            elevation={0}
                            sx={{
                                py: 8,
                                textAlign: 'center',
                                borderRadius: 3,
                                bgcolor: alpha(theme.palette.grey[500], 0.04),
                                border: `2px dashed ${alpha(theme.palette.grey[500], 0.2)}`,
                            }}
                        >
                            <PersonIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 2 }} />
                            <Typography color="text.secondary">
                                ไม่พบผู้เข้าสอบ
                            </Typography>
                        </Paper>
                    ) : (
                        rows.data.map((row) => (
                            <ParticipantCard
                                key={row.id}
                                row={row}
                                exam={exam}
                                onAction={handleCardAction}
                                onViewCheat={openCheatHistory}
                            />
                        ))
                    )}

                    {/* Mobile Pagination */}
                    {rows.last_page > 1 && (
                        <Stack
                            direction="row"
                            justifyContent="center"
                            alignItems="center"
                            spacing={2}
                            sx={{ mt: 3, mb: 2 }}
                        >
                            <Button
                                variant="outlined"
                                disabled={paginationModel.page === 0}
                                onClick={() => handlePaginationChange({
                                    ...paginationModel,
                                    page: paginationModel.page - 1,
                                })}
                                sx={{ borderRadius: 2 }}
                            >
                                ก่อนหน้า
                            </Button>
                            <Typography variant="body2" color="text.secondary">
                                {paginationModel.page + 1} / {rows.last_page}
                            </Typography>
                            <Button
                                variant="outlined"
                                disabled={paginationModel.page >= rows.last_page - 1}
                                onClick={() => handlePaginationChange({
                                    ...paginationModel,
                                    page: paginationModel.page + 1,
                                })}
                                sx={{ borderRadius: 2 }}
                            >
                                ถัดไป
                            </Button>
                        </Stack>
                    )}
                </Box>
            ) : (

                <Paper
                    elevation={0}
                    sx={{
                        height: 650,
                        borderRadius: 3,
                        border: `1px solid ${theme.palette.divider}`,
                        overflow: 'hidden',
                    }}
                >
                    <DataGrid
                        localeText={{
                            noRowsLabel: 'ไม่มีข้อมูล',
                            MuiTablePagination: {
                                labelRowsPerPage: 'แถวต่อหน้า',
                                labelDisplayedRows: ({ from, to, count }) =>
                                    `${from}–${to} จาก ${count !== -1 ? count : `มากกว่า ${to}`}`,
                            },
                        }}
                        loading={loading}
                        disableColumnMenu
                        rows={rows.data}
                        rowCount={rows.total}
                        columns={columns}
                        getRowId={(r) => r.id}
                        paginationModel={paginationModel}
                        onPaginationModelChange={handlePaginationChange}
                        pageSizeOptions={[25, 50, 100]}
                        paginationMode="server"
                        sortingMode="server"
                        sortingOrder={['asc', 'desc']}
                        sortModel={[{ field: sort.field, sort: sort.direction as 'asc' | 'desc' }]}
                        onSortModelChange={(model) => {
                            if (model[0]?.sort) {
                                handleSortChange(model[0].field, model[0].sort);
                            }
                        }}
                        disableRowSelectionOnClick
                        sx={{
                            border: "none",
                            ".MuiDataGrid-columnHeaders": {
                                bgcolor: alpha(theme.palette.primary.main, 0.04),
                                borderRadius: 0,
                            },
                            ".MuiDataGrid-columnHeaderTitle": {
                                fontWeight: 600,
                            },
                            ".MuiDataGrid-row": {
                                '&:hover': {
                                    bgcolor: alpha(theme.palette.primary.main, 0.04),
                                },
                            },
                            ".MuiDataGrid-cell": {
                                display: 'flex',
                                alignItems: "center",
                            },
                        }}
                    />
                </Paper>
            )}


            <Dialog
                open={cheatModalOpen}
                onClose={() => setCheatModalOpen(false)}
                fullWidth
                maxWidth="sm"
                TransitionComponent={SlideTransition}
                PaperProps={{
                    sx: {
                        borderRadius: { xs: 0, sm: 3 },
                        m: { xs: 0, sm: 2 },
                        position: { xs: 'fixed', sm: 'relative' },
                        bottom: { xs: 0, sm: 'auto' },
                        maxHeight: { xs: '80vh', sm: 'calc(100% - 64px)' },
                        width: { xs: '100%', sm: 'auto' },
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <HistoryIcon color="error" />
                    <Box sx={{ flex: 1 }}>
                        <Typography variant="h6" fontWeight={600}>
                            ประวัติการโกง
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {selectedStudent?.name}
                        </Typography>
                    </Box>
                    <IconButton onClick={() => setCheatModalOpen(false)} size="small">
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers>
                    {cheatHistory.length === 0 ? (
                        <Box sx={{ py: 4, textAlign: 'center' }}>
                            <CheckCircle sx={{ fontSize: 48, color: 'success.main', mb: 2 }} />
                            <Typography color="text.secondary">
                                ไม่พบประวัติการโกง
                            </Typography>
                        </Box>
                    ) : (
                        <List disablePadding>
                            {cheatHistory.map((c, i) => (
                                <ListItem
                                    key={i}
                                    sx={{
                                        bgcolor: alpha(theme.palette.error.main, 0.04),
                                        borderRadius: 2,
                                        mb: 1,
                                    }}
                                >
                                    <ListItemIcon>
                                        <WarningIcon color="error" />
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={formatCheatType(c.type)}
                                        secondary={c.time}
                                        primaryTypographyProps={{ fontWeight: 600 }}
                                    />
                                </ListItem>
                            ))}
                        </List>
                    )}
                </DialogContent>
            </Dialog>


            <Dialog
                open={confirmOpen}
                onClose={closeConfirm}
                maxWidth="xs"
                fullWidth
                TransitionComponent={SlideTransition}
                PaperProps={{
                    sx: {
                        borderRadius: { xs: 0, sm: 3 },
                        m: { xs: 0, sm: 2 },
                        position: { xs: 'fixed', sm: 'relative' },
                        bottom: { xs: 0, sm: 'auto' },
                        width: { xs: '100%', sm: 'auto' },
                    },
                }}
            >

                <IconButton
                    onClick={closeConfirm}
                    disabled={actionLoading}
                    sx={{
                        position: 'absolute',
                        right: 8,
                        top: 8,
                        zIndex: 1,
                    }}
                >
                    <CloseIcon />
                </IconButton>


                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'center',
                        pt: 4,
                        pb: 1,
                    }}
                >
                    <Avatar
                        sx={{
                            width: 72,
                            height: 72,
                            bgcolor: alpha(
                                confirmAction?.type === "allow"
                                    ? theme.palette.success.main
                                    : confirmAction?.type === "block"
                                        ? theme.palette.warning.main
                                        : theme.palette.error.main,
                                0.15
                            ),
                            animation: 'pulse 2s ease-in-out infinite',
                            '@keyframes pulse': {
                                '0%, 100%': { transform: 'scale(1)' },
                                '50%': { transform: 'scale(1.05)' },
                            },
                        }}
                    >
                        {confirmAction?.type === "allow" ? (
                            <AllowIcon sx={{ fontSize: 36, color: 'success.main' }} />
                        ) : confirmAction?.type === "block" ? (
                            <BlockIcon sx={{ fontSize: 36, color: 'warning.main' }} />
                        ) : (
                            <DeleteIcon sx={{ fontSize: 36, color: 'error.main' }} />
                        )}
                    </Avatar>
                </Box>

                <DialogTitle sx={{ textAlign: 'center', pt: 2, fontWeight: 700 }}>
                    {confirmAction?.type === "kick" && "ปลดออกจากการสอบ"}
                    {confirmAction?.type === "allow" && "อนุญาตให้สอบต่อ"}
                    {confirmAction?.type === "block" && "บล็อกผู้เข้าสอบ"}
                </DialogTitle>

                <DialogContent sx={{ textAlign: 'center', px: 3 }}>
                    <Typography color="text.secondary" sx={{ mb: 2 }}>
                        {confirmAction?.type === "kick" && (
                            <>คุณต้องการปลด <b>{confirmAction.student.name}</b> ออกจากการสอบ?</>
                        )}
                        {confirmAction?.type === "allow" && (
                            <>อนุญาตให้ <b>{confirmAction.student.name}</b> กลับเข้าสอบต่อ?</>
                        )}
                        {confirmAction?.type === "block" && (
                            <>คุณต้องการบล็อก <b>{confirmAction.student.name}</b> จากการสอบ?</>
                        )}
                    </Typography>

                    {confirmAction?.type === "allow" && (
                        <Box
                            sx={{
                                mt: 2,
                                p: 2,
                                borderRadius: 2,
                                bgcolor: alpha(theme.palette.warning.main, 0.08),
                                border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`,
                            }}
                        >
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={resetAnswers}
                                        onChange={(e) => setResetAnswers(e.target.checked)}
                                        color="warning"
                                    />
                                }
                                label={
                                    <Box>
                                        <Typography variant="body2" fontWeight={600}>
                                            รีเซ็ตคำตอบและสุ่มข้อสอบใหม่
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            ไม่ติ๊ก: นักเรียนทำต่อโดยคำตอบเดิมอยู่ครบ ติ๊ก: ลบคำตอบทั้งหมดอย่างถาวร และกู้คืนไม่ได้
                                        </Typography>
                                    </Box>
                                }
                                sx={{
                                    alignItems: 'flex-start',
                                    m: 0,
                                    '& .MuiCheckbox-root': {
                                        pt: 0,
                                    },
                                }}
                            />
                        </Box>
                    )}
                    {confirmAction?.type === "kick" && (
                        <Typography variant="caption" color="error" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                            <WarningIcon sx={{ fontSize: 14 }} />
                            การดำเนินการนี้ไม่สามารถย้อนกลับได้
                        </Typography>
                    )}
                </DialogContent>

                <DialogActions
                    sx={{
                        px: 3,
                        pb: { xs: 4, sm: 3 },
                        pt: 2,
                        flexDirection: { xs: 'column', sm: 'row' },
                        gap: 1.5,
                    }}
                >
                    <Button
                        onClick={closeConfirm}
                        disabled={actionLoading}
                        variant="outlined"
                        fullWidth={isSmall}
                        sx={{
                            borderRadius: 2,
                            py: 1.25,
                            order: { xs: 2, sm: 1 },
                            borderColor: 'divider',
                            color: 'text.secondary',
                        }}
                    >
                        ยกเลิก
                    </Button>
                    <Button
                        variant="contained"
                        color={
                            confirmAction?.type === "allow"
                                ? "success"
                                : confirmAction?.type === "block"
                                    ? "warning"
                                    : "error"
                        }
                        onClick={handleConfirm}
                        disabled={actionLoading}
                        fullWidth={isSmall}
                        startIcon={actionLoading ? <CircularProgress size={18} color="inherit" /> : null}
                        sx={{
                            borderRadius: 2,
                            py: 1.25,
                            px: 3,
                            order: { xs: 1, sm: 2 },
                            fontWeight: 600,
                        }}
                    >
                        {actionLoading ? 'กำลังดำเนินการ...' : 'ยืนยัน'}
                    </Button>
                </DialogActions>
            </Dialog>
        </AuthLayout>
    );
}

function formatCheatType(t) {
    return {
        tab_switch: "สลับหน้าจอ",
        exit_fullscreen: "ออกจากโหมดเต็มจอ",
        screen_resize_split: "แบ่งหน้าจอ",
        window_blur: "หน้าต่างลอย / แชทเฮด"
    }[t] || t;
}

function statusLabel(s) {
    return {
        not_started: "ยังไม่เริ่ม",
        started: "กำลังสอบ",
        paused: "ต้องตรวจสอบ",
        finished: "ส่งคำตอบแล้ว",
        allowed_continue: "กลับมาสอบต่อ",
        banned: "ถูกระงับ",
        review_required: "รอตรวจสอบ",
    }[s] || s;
}

function statusIcon(s) {
    const icons = {
        not_started: <School sx={{ fontSize: 18 }} />,
        started: <School sx={{ fontSize: 18 }} />,
        paused: <PauseCircle sx={{ fontSize: 18 }} />,
        finished: <CheckCircle sx={{ fontSize: 18 }} />,
        allowed_continue: <PlayCircle sx={{ fontSize: 18 }} />,
        banned: <HighlightOff sx={{ fontSize: 18 }} />,
        review_required: <Report sx={{ fontSize: 18 }} />,
    };
    return icons[s] || <School sx={{ fontSize: 18 }} />;
}

function statusColor(s) {
    return {
        not_started: "default",
        started: "primary",
        paused: "warning",
        finished: "success",
        allowed_continue: "success",
        banned: "error",
        review_required: "error",
    }[s] || "default";
}

function statusColorValue(s, theme) {
    const colors = {
        not_started: theme.palette.grey[500],
        started: theme.palette.primary.main,
        paused: theme.palette.warning.main,
        finished: theme.palette.success.main,
        allowed_continue: theme.palette.success.main,
        banned: theme.palette.error.main,
        review_required: theme.palette.error.main,
    };
    return colors[s] || theme.palette.grey[500];
}
