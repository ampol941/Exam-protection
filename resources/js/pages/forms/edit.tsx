import { useState } from "react";
import { Paper, Stack, Typography, Button, Box } from "@mui/material";
import ShareIcon from "@mui/icons-material/Share";
import MonitorIcon from "@mui/icons-material/Monitor";
import TabEdit from "@/components/forms/edit/TabEdit";
import ShareLinkDialog from "@/components/forms/edit/tabSession/ShareLinkDialog";
import { Link } from "@inertiajs/react";
import AuthLayout from "@/layouts/AuthLayout";

export default function Edit({ formData, exam, classrooms, courses, audience }: any) {
    const [openShare, setOpenShare] = useState(false);

    const examId = exam?.id;
    const joinLink = examId ? `${window.location.origin}/exams/${examId}/join` : "";
    const monitorUrl = examId ? `/exams/${examId}/monitor` : "";

    return (
        <AuthLayout>
            <Paper
                elevation={0}
                sx={{
                    p: { xs: 2, sm: 2.5 },
                    mb: 3,
                    borderRadius: 3,
                    border: "1px solid #e0e0e0",
                    bgcolor: "#f8f9fa",
                }}
            >
                <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "stretch", sm: "center" }}
                    spacing={2}
                >
                    <Box>
                        <Typography variant="h6" fontWeight={700}>
                            จัดการและแก้ไขแบบทดสอบ
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            ลิงก์ข้อสอบพร้อมใช้งานสำหรับผู้เข้าสอบตลอดเวลา (ผู้เข้าสอบปัจจุบัน {exam?.participants_count ?? 0} คน)
                        </Typography>
                    </Box>

                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                        <Button
                            variant="contained"
                            color="primary"
                            startIcon={<ShareIcon />}
                            onClick={() => setOpenShare(true)}
                            sx={{ borderRadius: 2, fontWeight: 600, whiteSpace: "nowrap" }}
                        >
                            แชร์ลิงก์สอบ (QR Code)
                        </Button>

                        {examId && (
                            <Button
                                component={Link}
                                href={monitorUrl}
                                variant="outlined"
                                color="warning"
                                startIcon={<MonitorIcon />}
                                sx={{ borderRadius: 2, fontWeight: 600, whiteSpace: "nowrap" }}
                            >
                                หน้าคุมสอบ / ดูผลคะแนน
                            </Button>
                        )}
                    </Stack>
                </Stack>
            </Paper>

            <TabEdit formData={formData} classrooms={classrooms} courses={courses} />

            <ShareLinkDialog
                open={openShare}
                onClose={() => setOpenShare(false)}
                link={joinLink}
                title={formData.title}
                monitorUrl={monitorUrl}
                audience={audience}
                formId={formData.id}
            />
        </AuthLayout>
    );
}
