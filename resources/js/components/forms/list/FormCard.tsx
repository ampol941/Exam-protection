import {
    Card,
    CardContent,
    CardActionArea,
    IconButton,
    Stack,
    Typography,
    Button,
    Divider,
    Box,
    Chip,
} from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import DescriptionIcon from "@mui/icons-material/Description";
import ShareIcon from "@mui/icons-material/Share";
import MonitorIcon from "@mui/icons-material/Monitor";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import { Link } from "@inertiajs/react";
import { AudienceChip } from "@/components/exams/ExamAudience";
import dayjs from "dayjs";
import "dayjs/locale/th";

dayjs.locale("th");

export default function FormCard({ f, openMenu, onShare }: any) {
    return (
        <Card
            sx={{
                borderRadius: 3,
                overflow: "hidden",
                border: "1px solid #e0e0e0",
                transition: "all 0.2s ease",
                "&:hover": { boxShadow: 4, borderColor: "#1976d2" },
            }}
        >
            <Link href={`/forms/${f.id}/edit`} style={{ textDecoration: "none", color: "inherit" }}>
                <CardActionArea component="div">
                    <CardContent sx={{ p: 2.5, pb: 1.5 }}>
                        <Stack
                            direction="row"
                            alignItems="flex-start"
                            justifyContent="space-between"
                            spacing={1}
                        >
                            <Typography sx={{ fontSize: "1.05rem", fontWeight: 600, lineHeight: 1.4 }}>
                                {f.title}
                            </Typography>

                            <IconButton
                                size="small"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    openMenu(e, f.id, f.title);
                                }}
                            >
                                <MoreVertIcon fontSize="small" />
                            </IconButton>
                        </Stack>

                        <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                            justifyContent="space-between"
                            sx={{ mt: 1.5 }}
                        >
                            <Stack direction="row" spacing={0.75} alignItems="center">
                                <DescriptionIcon sx={{ fontSize: 17, color: "#673ab7" }} />
                                <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                                    {`${dayjs(f.created_at).format("DD MMM ")}${dayjs(f.created_at).year() + 543}`}
                                </Typography>
                            </Stack>

                            <Chip
                                size="small"
                                icon={<PeopleAltOutlinedIcon sx={{ fontSize: 15 }} />}
                                label={`ผู้เข้าสอบ ${f.participants_count ?? 0} คน`}
                                variant="outlined"
                                sx={{ height: 24, fontSize: "0.75rem" }}
                            />
                        </Stack>

                        {/* ใครเข้าสอบได้: เตือนเมื่อยังไม่ได้เลือกชั้นเรียนหรือรายวิชา */}
                        <Box sx={{ mt: 1 }}>
                            <AudienceChip audience={f.audience} />
                        </Box>
                    </CardContent>
                </CardActionArea>
            </Link>

            <Divider />

            <Box sx={{ px: 2, py: 1.25, bgcolor: "#fafafa", display: "flex", gap: 1 }}>
                <Button
                    size="small"
                    variant="contained"
                    color="primary"
                    startIcon={<ShareIcon fontSize="small" />}
                    onClick={() => onShare(f)}
                    sx={{ flex: 1, borderRadius: 2, textTransform: "none", fontWeight: 600 }}
                >
                    แชร์ลิงก์สอบ
                </Button>

                {f.exam_id && (
                    <Button
                        component={Link}
                        href={`/exams/${f.exam_id}/monitor`}
                        size="small"
                        variant="outlined"
                        color="warning"
                        startIcon={<MonitorIcon fontSize="small" />}
                        sx={{ flex: 1, borderRadius: 2, textTransform: "none", fontWeight: 600 }}
                    >
                        หน้าคุมสอบ
                    </Button>
                )}
            </Box>
        </Card>
    );
}
