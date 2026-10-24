import {
    Paper, Stack, Typography, Button, IconButton
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import ShareIcon from '@mui/icons-material/Share';
import { Link, router } from '@inertiajs/react';
import ConfirmDialog from "./ConfirmDialog";
import ShareLinkDialog from "@/components/forms/edit/tabSession/ShareLinkDialog";
import EditIcon from "@mui/icons-material/Edit";
import EditSessionDialog from "./EditSessionDialog";
import { monitor } from "@/routes/exams";
import { showJoin } from "@/actions/App/Http/Controllers/ExamController";
import { openExam, closeExam, destroy } from '@/actions/App/Http/Controllers/ExamController';
import { getExamStatus } from "@/lib/getExamStatus";
import { useState } from "react";

export default function SessionCard({ s, formId }) {
    const status = getExamStatus(s.start_date, s.end_date);
    const [openDelete, setOpenDelete] = useState(false);
    const [openShare, setOpenShare] = useState(false);
    const [openEdit, setOpenEdit] = useState(false);
    const joinLink = window.location.origin + showJoin(s.id).url;

    function handleOpen() {
        router.post(openExam(s.id).url);
    }

    function handleClose() {
        router.post(closeExam(s.id).url);
    }

    function handleDelete() {
        router.delete(destroy(s.id).url, {
            preserveScroll: true,
            onSuccess: () => setOpenDelete(false),
        });
    }

    return (
        <>
            <Paper
                elevation={0}
                sx={{
                    p: 2.5,
                    borderRadius: 3,
                    border: "1px solid #e0e0e0",
                    boxShadow: 1,
                }}
            >
                <Stack spacing={1}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        {s.title}
                    </Typography>

                    <Stack spacing={0.3} sx={{ fontSize: "0.9rem" }}>
                        <Typography color="text.secondary">เริ่ม: {s.start_date}</Typography>
                        <Typography color="text.secondary">สิ้นสุด: {s.end_date}</Typography>
                        <Typography color="text.secondary">
                            ผู้เข้าสอบ: {s.participants_count} คน
                        </Typography>

                        <Typography
                            sx={{
                                fontWeight: 600,
                                mt: 0.5,
                                color:
                                    status === "open"
                                        ? "#4caf50"
                                        : status === "waiting"
                                            ? "#ff9800"
                                            : "#f44336",
                            }}
                        >
                            สถานะ:
                            {status === "open"
                                ? " กำลังเปิดสอบ"
                                : status === "waiting"
                                    ? " รอเปิดสอบ"
                                    : " หมดเวลาสอบ"}
                        </Typography>
                    </Stack>


                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2 }}>
                        <Link href={monitor(s.id)} style={{ width: "100%" }}>
                            <Button fullWidth size="small" color="warning" variant="outlined">
                                ควบคุมการสอบ
                            </Button>
                        </Link>

                        {status === "waiting" && (
                            <Button fullWidth size="small" color="success" variant="outlined" onClick={handleOpen}>
                                เปิดสอบทันที
                            </Button>
                        )}

                        {status === "open" && (
                            <Button fullWidth size="small" color="error" variant="outlined" onClick={handleClose}>
                                ปิดสอบทันที
                            </Button>
                        )}

                        <IconButton color="info" onClick={() => setOpenEdit(true)}>
                            <EditIcon fontSize="small" />
                        </IconButton>


                        <IconButton color="error" onClick={() => setOpenDelete(true)}>
                            <DeleteIcon fontSize="small" />
                        </IconButton>


                        <IconButton color="primary" onClick={() => setOpenShare(true)}>
                            <ShareIcon fontSize="small" />
                        </IconButton>
                    </Stack>
                </Stack>
            </Paper>


            <ConfirmDialog
                open={openDelete}
                onClose={() => setOpenDelete(false)}
                onConfirm={handleDelete}
                title="ลบรอบสอบ"
                description={`คุณแน่ใจหรือไม่ว่าต้องการลบรอบสอบ "${s.title}" ? การกระทำนี้ไม่สามารถย้อนกลับได้`}
                confirmText="ลบ"
                danger
            />


            <ShareLinkDialog
                open={openShare}
                onClose={() => setOpenShare(false)}
                link={joinLink}
                title={s.title}
            />
            <EditSessionDialog
                open={openEdit}
                onClose={() => setOpenEdit(false)}
                session={s}
                formId={formId}
            />
        </>
    );
}