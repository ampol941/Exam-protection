import { useEffect, useState, useMemo } from "react";
import {
    Box,
    Typography,
    Chip,
    Button,
    LinearProgress,
    Stack,
    Card,
    CardContent,
    Divider,
    Paper,
    DialogContent,
    DialogTitle,
    ListItemText,
    List,
    ListItem,
    Dialog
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
    Delete,
    Remove,
    RemoveCircle,
} from "@mui/icons-material";

import Echo from "@/lib/echo";
import { Link, router } from "@inertiajs/react";
import AuthLayout from '@/layouts/AuthLayout';
import { ExamStatsCard } from '@/components/exams/ExamStatsCard';
import { allowCheat } from '@/actions/App/Http/Controllers/ExamController';
import { banCheat } from '@/actions/App/Http/Controllers/ExamController';
import { exportMethod } from "@/actions/App/Http/Controllers/ExamController";
import { kick } from "@/actions/App/Http/Controllers/ExamController";
export default function Monitor({ exam, participants }) {
    console.log(exam);
    const [rows, setRows] = useState(participants);
    const [cheatModalOpen, setCheatModalOpen] = useState(false);
    const [cheatHistory, setCheatHistory] = useState([]);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [confirmAction, setConfirmAction] = useState<null | {
        type: "kick" | "allow" | "block";
        student: any;
    }>(null);

    const [paginationModel, setPaginationModel] = useState({
        page: (participants?.current_page || 1) - 1,
        pageSize: participants?.per_page || 25,
    });

    function openCheatHistory(row) {
        router.get(
            `/exams/${exam.id}/cheat-history/${row.id}`,
            {},
            {
                preserveScroll: true,
                preserveState: true,
                only: ['cheatHistory', 'selectedStudent'], // ดึงเฉพาะ props ที่ต้องการ
                onSuccess: (page) => {
                    setCheatHistory(page.props.cheatHistory);
                    setSelectedStudent(page.props.selectedStudent);
                    setCheatModalOpen(true);
                }
            }
        );

    }


    const stats = {
        wrongMost: { question: "ข้อ 5", percent: 62 },
        statusCount: { started: 20, paused: 2, finished: 15, not_started: 10 },
        scoreAvg: 68,
        scoreMax: 95,
        scoreMin: 12,
        progressAvg: 54,
    }

    // --- Realtime update ---
    useEffect(() => {
        Echo.private(`exam.${exam.id}`)
            .listen(".ParticipantUpdated", (e) => {
                const p = e.participant;
                console.log(p)
                setRows(prev => {
                    const exists = prev.data.find(s => s.id === p.id);

                    return {
                        ...prev,
                        data: exists
                            ? prev.data.map(s => s.id === p.id ? { ...s, ...p } : s)
                            : [p, ...prev.data],
                    };
                });

            })
            .listen("ParticipantCheated", (e) => {
                alert(`⚠ ตรวจพบการโกง: ${e.student.name}`);
            });
    }, []);
    function openConfirm(type, student) {
        setConfirmAction({ type, student });
        setConfirmOpen(true);
    }

    function closeConfirm() {
        setConfirmOpen(false);
        setConfirmAction(null);
    }

    function handleConfirm() {
        if (!confirmAction) return;

        const { type, student } = confirmAction;

        if (type === "kick") {
            router.post(
                kick([exam.id, student.id]).url,
                {},
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        // 🔥 ลบผู้เข้าสอบออกจาก client ทันที
                        setRows(prev => ({
                            ...prev,
                            data: prev.data.filter(r => r.id !== student.id),
                            total: prev.total - 1,
                        }));

                    },
                }
            );
        }


        if (type === "allow") {
            router.post(allowCheat([exam.id, student.id]).url);
        }

        if (type === "block") {
            router.post(banCheat([exam.id, student.id]).url);
        }

        closeConfirm();
    }


    // -----------------------------------------------------
    // DATA GRID COLUMNS
    // -----------------------------------------------------
    const columns = useMemo(() => [
        {
            field: "number",
            headerName: "รหัสประจำตัวนักเรียน",
            width: 150,
            align: "center",
            headerAlign: "center",
        },
        {
            field: "score",
            headerName: "คะแนน",
            width: 90,
            align: "center",
            headerAlign: "center",
            renderCell: ({ row }) => (
                <Chip
                    label={row.score ?? "-"}
                    color="primary"
                    sx={{ fontWeight: 700 }}
                />
            ),
        },
        {
            field: "correct",
            headerName: "ถูก",
            width: 90,
            align: "center",
            headerAlign: "center",
            renderCell: ({ row }) => (
                <Chip
                    icon={<CheckCircle />}
                    label={row.correct ?? "-"}
                    color="success"
                />
            ),
        },
        {
            field: "wrong",
            headerName: "ผิด",
            width: 90,
            align: "center",
            headerAlign: "center",
            renderCell: ({ row }) => (
                <Chip
                    icon={<HighlightOff />}
                    label={row.wrong ?? "-"}
                    color="error"
                />
            ),
        },
        {
            field: "name",
            headerName: "ชื่อ - สกุล",
            flex: 1,
            minWidth: 200,
        },
        {
            field: "room",
            headerName: "ห้อง",
            width: 120,
        },
        {
            field: "status",
            headerName: "สถานะ",
            width: 170,
            renderCell: ({ row }) => (
                <Chip
                    icon={statusIcon(row.status)}
                    label={statusLabel(row.status)}
                    color={statusColor(row.status)}
                    sx={{ fontWeight: 600 }}
                />
            ),
        },
        {
            field: "progress",
            headerName: "ความคืบหน้า",
            flex: 1,
            minWidth: 240,
            renderCell: ({ row }) => {
                const total = exam.form.questions_count;
                console.log(participants)
                const v = Math.round((row.answered_count / total) * 100);

                return (
                    <Box sx={{ width: "100%" }}>
                        <Typography sx={{ fontSize: "0.75rem", mb: 0.5 }}>
                            {row.answered_count}/{total}
                        </Typography>
                        <LinearProgress
                            variant="determinate"
                            value={v}
                            sx={{
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: "#e0e0e0",
                            }}
                        />
                    </Box>
                );
            },
        },
        {
            field: "cheat_count",
            headerName: "โกง",
            width: 110,
            align: "center",
            headerAlign: "center",
            renderCell: ({ row }) => (
                <Button
                    variant="outlined"
                    color="error"
                    size="small"
                    onClick={() => openCheatHistory(row)}
                >
                    {row.cheat_count ?? 0} ครั้ง
                </Button>
            )
        },

        {
            field: "actions",
            headerName: "การจัดการ",
            width: 250,
            sortable: false,
            renderCell: ({ row }) => {
                if (row.status !== "paused") return (
                    <Button
                        size="small"
                        variant="contained"
                        color="error"
                        startIcon={<RemoveCircle />}
                        onClick={() => openConfirm("kick", row)}
                    >
                        ปลด
                    </Button>
                )

                return (
                    <Stack direction="row" spacing={1}>
                        <Button
                            size="small"
                            variant="contained"
                            color="error"
                            startIcon={<RemoveCircle />}
                            onClick={() => openConfirm("kick", row)}
                        >
                            ปลด
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            color="success"
                            onClick={() => openConfirm("allow", row)}
                        >
                            อนุญาต
                        </Button>

                        <Button
                            size="small"
                            variant="outlined"
                            color="warning"
                            onClick={() => openConfirm("block", row)}
                        >
                            บล็อก
                        </Button>
                    </Stack>
                );
            },
        },
    ], []);

    // -----------------------------------------------------
    // UI
    // -----------------------------------------------------
    // @ts-ignore
    return (
        <AuthLayout mode={1}>

            {/* HEADER CARD */}
            <Card
                sx={{
                    mb: 4,
                    p: 3,
                    borderRadius: 3,
                    boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
                    background: "linear-gradient(135deg, #f5f7fb, #ffffff)",
                }}
            >
                <Stack direction="row" spacing={2} alignItems="center">
                    <MonitorIcon sx={{ fontSize: 45, color: "#1976d2" }} />

                    <Box>
                        <Typography variant="h5" fontWeight={700}>
                            หน้าคุมสอบ
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {exam.form.title} ({exam.title})
                        </Typography>
                    </Box>
                    <a href={exportMethod(exam.id).url}>
                        <Button variant="contained">
                            ส่งออกเป็นไฟล์ Excel
                        </Button>
                    </a>

                </Stack>
            </Card>
            {/*<Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: "wrap" }}>*/}

            {/*    /!* 1) ข้อที่ผิดมากสุด *!/*/}
            {/*    <ExamStatsCard*/}
            {/*        title="ข้อที่ผิดมากที่สุด"*/}
            {/*        value={`${stats.wrongMost.percent}%`}*/}
            {/*        subtitle={`ข้อที่: ${stats.wrongMost.question}`}*/}
            {/*        progress={stats.wrongMost.percent}*/}
            {/*    />*/}

            {/*    /!* 2) สถานะรวม *!/*/}
            {/*    <ExamStatsCard*/}
            {/*        title="ผู้สอบที่กำลังสอบ"*/}
            {/*        value={stats.statusCount.started}*/}
            {/*        subtitle={`${stats.statusCount.paused} ต้องตรวจสอบ`}*/}
            {/*    />*/}

            {/*    /!* 3) ค่าเฉลี่ยคะแนน *!/*/}
            {/*    <ExamStatsCard*/}
            {/*        title="คะแนนเฉลี่ย"*/}
            {/*        value={stats.scoreAvg}*/}
            {/*        subtitle={`สูงสุด ${stats.scoreMax} / ต่ำสุด ${stats.scoreMin}`}*/}
            {/*    />*/}

            {/*    /!* 4) ความคืบหน้าเฉลี่ย *!/*/}
            {/*    <ExamStatsCard*/}
            {/*        title="ความคืบหน้าเฉลี่ย"*/}
            {/*        value={`${stats.progressAvg}%`}*/}
            {/*        subtitle="จากจำนวนข้อทั้งหมด"*/}
            {/*        progress={stats.progressAvg}*/}
            {/*    />*/}

            {/*</Stack>*/}
            {/* DATA GRID BOX */}
            <Paper
                elevation={3}
                sx={{
                    p: 2,
                    height: 650,
                    borderRadius: 3,
                }}
            >
                <DataGrid
                    localeText={{
                        noRowsLabel: 'ไม่มีข้อมูล',
                        paginationRowsPerPage: 'แถวต่อหน้า',
                        paginationDisplayedRows: ({ from, to, count, estimated }) => {
                            if (!estimated) {
                                return `${from}–${to} จาก ${count !== -1 ? count : `more than ${to}`}`;
                            }
                            const estimatedLabel = estimated && estimated > to ? `around ${estimated}` : `more than ${to}`;
                            return `${from}–${to} จาก ${count !== -1 ? count : estimatedLabel}`;
                        },
                    }}
                    rows={rows.data}
                    rowCount={rows.total}
                    columns={columns}
                    getRowId={(r) => r.id}

                    // 🔥 ใช้ paginationModel แทน
                    paginationModel={paginationModel}
                    onPaginationModelChange={(newModel) => {
                        setPaginationModel(newModel);

                        // ส่ง request ไปที่ backend
                        router.get(
                            `/exams/${exam.id}/monitor`,
                            {
                                page: newModel.page + 1,
                                perPage: newModel.pageSize
                            },
                            {
                                preserveState: true,
                                preserveScroll: true,
                                replace: true,
                                onSuccess: (page) => {
                                    setRows(page.props.participants);
                                }
                            }
                        );
                    }}

                    pageSizeOptions={[25, 50, 100]}
                    paginationMode="server"
                    disableRowSelectionOnClick

                    sx={{
                        border: "none",
                        ".MuiDataGrid-columnHeaders": {
                            backgroundColor: "#f3f6fb",
                            borderRadius: 2,
                        },
                        ".MuiDataGrid-row": {
                            borderRadius: 2,
                        },
                        ".MuiDataGrid-cell": {
                            alignItems: "center",
                        },
                    }}
                />

                <Button />

                <Dialog
                    open={cheatModalOpen}
                    onClose={() => setCheatModalOpen(false)}
                    fullWidth
                    maxWidth="sm"
                >
                    <DialogTitle>
                        ประวัติการโกง — {selectedStudent?.name}
                    </DialogTitle>

                    <DialogContent dividers>
                        {cheatHistory.length === 0 ? (
                            <Typography color="text.secondary">ไม่พบประวัติการโกง</Typography>
                        ) : (
                            <List>
                                {cheatHistory.map((c, i) => (
                                    <div key={i}>
                                        <ListItem>
                                            <ListItemText
                                                primary={`เวลา: ${c.time}`}
                                                secondary={`ประเภท: ${formatCheatType(c.type)}`}
                                            />
                                        </ListItem>
                                        <Divider />
                                    </div>
                                ))}
                            </List>
                        )}
                    </DialogContent>
                </Dialog>
            </Paper>
            <Dialog open={confirmOpen} onClose={closeConfirm} maxWidth="xs" fullWidth>
                <DialogTitle>
                    ยืนยันการดำเนินการ
                </DialogTitle>

                <DialogContent>
                    <Typography>
                        {confirmAction?.type === "kick" && (
                            <>คุณต้องการ <b>ปลด</b> ผู้เข้าสอบ <b>{confirmAction.student.name}</b> ออกจากการสอบใช่หรือไม่?</>
                        )}
                        {confirmAction?.type === "allow" && (
                            <>อนุญาตให้ <b>{confirmAction.student.name}</b> กลับเข้าสอบต่อ?</>
                        )}
                        {confirmAction?.type === "block" && (
                            <>คุณต้องการ <b>บล็อก</b> ผู้เข้าสอบ <b>{confirmAction.student.name}</b> ใช่หรือไม่?</>
                        )}
                    </Typography>
                </DialogContent>

                <Stack direction="row" spacing={2} sx={{ p: 2, justifyContent: "flex-end" }}>
                    <Button onClick={closeConfirm}>
                        ยกเลิก
                    </Button>
                    <Button
                        variant="contained"
                        color={confirmAction?.type === "kick" || confirmAction?.type === "block" ? "error" : "success"}
                        onClick={handleConfirm}
                    >
                        ยืนยัน
                    </Button>
                </Stack>
            </Dialog>

        </AuthLayout>
    );
}

// ----------------------------
// STATUS CONFIG (UI)
// ----------------------------
function formatCheatType(t) {
    return {
        tab_switch: "สลับหน้าจอ",
        exit_fullscreen: "ออกจากโหมดเต็มจอ",
        screen_resize_split: "แบ่งหน้าจอ"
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
    return {
        started: <School />,
        paused: <PauseCircle />,
        finished: <CheckCircle />,
        allowed_continue: <PlayCircle />,
        banned: <HighlightOff />,
        review_required: <Report />,
    }[s] || <School />;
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
