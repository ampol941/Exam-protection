// components/forms/FormCard.jsx
import {
    Card,
    CardContent,
    CardActionArea,
    IconButton,
    Stack,
    Typography,
} from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import DescriptionIcon from "@mui/icons-material/Description";
import { Link } from "@inertiajs/react";
import dayjs from 'dayjs';
import "dayjs/locale/th";

// ตั้งภาษาเป็นไทย
dayjs.locale("th");
export default function FormCard({ f, openMenu }) {
    return (
        <Link href={`/forms/${f.id}/edit`} style={{ textDecoration: "none" }}>
            <Card
                sx={{
                    borderRadius: 2,
                    overflow: "hidden",
                    border: "1px solid #e0e0e0",
                    "&:hover": { boxShadow: 4 },
                }}
            >
                {/* 🔥 สำคัญ: ไม่ให้เป็น button */}
                <CardActionArea component="div">
                    <CardContent sx={{ p: 2 }}>
                        <Typography sx={{ fontSize: "1rem", fontWeight: 500 }}>
                            {f.title}
                        </Typography>

                        <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                            sx={{ mt: 1 }}
                        >
                            <Stack direction="row" spacing={1} alignItems="center">
                                <DescriptionIcon sx={{ fontSize: 18, color: "#673ab7" }} />
                                <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
                                    สร้างเมื่อ {
                                    `${dayjs(f.created_at).format('DD MMM ')}${dayjs(f.created_at).year() + 543}`
                                }

                                </Typography>
                            </Stack>

                            <IconButton
                                size="small"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    openMenu(e, f.id);
                                }}
                            >
                                <MoreVertIcon />
                            </IconButton>
                        </Stack>
                    </CardContent>
                </CardActionArea>
            </Card>
        </Link>
    );
}
