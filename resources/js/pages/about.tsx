import { Box, Typography, Grid, Card, CardContent, Avatar } from "@mui/material";
import AuthLayout from '@/layouts/AuthLayout';

const team = [
    {
        name: "นายวชิรวิทย์ อาสนะคงอยู่",
        role: "Fullstack Developer",
        img: "/mark.jpg",
        quote: "ผู้พัฒนาเว็บไซต์ ระบบข้อสอบ และระบบป้องกันการทุจริต",
    },
    {
        name: "นายวันชัย แจ่มแจ้ง",
        role: "System Planner",
        img: "/q.jpg",
        quote: "ผู้วางแผนงาน และให้ข้อเสนอแนะในการพัฒนาระบบ",
    },
    {
        name: "นายธนกฤต แสงโพธิ์แก้ว",
        role: "Team Member",
        img: "/pond.jpeg",
        quote: "สมาชิกในกลุ่มโครงงาน และมีส่วนร่วมในการสนับสนุนการดำเนินงาน",
    },
];

export default function TeamPage() {
    return (
        <AuthLayout mode={1}>



            {/* Title */}
            <Box sx={{ textAlign: "center", mb: 6 }}>
                <Typography variant="h4" sx={{ fontWeight: 800 }}>
                    ผู้จัดทำโครงงาน
                </Typography>

                <Box
                    sx={{
                        width: 120,
                        height: 5,
                        mx: "auto",
                        mt: 1,
                        borderRadius: 3,
                    }}
                />

                <Typography sx={{ mt: 2, color: "text.secondary" }}>
                    โครงงานระบบข้อสอบออนไลน์และระบบป้องกันการทุจริต
                </Typography>
            </Box>

            {/* Team Grid */}
            <Grid
                container
                spacing={4}
                sx={{
                    maxWidth: 1000,
                    mx: "auto",
                }}
            >
                {team.map((member, index) => (
                    <Grid item size={{xs: 12, sm: 6, md: 4}} key={index}>
                        <Card
                            sx={{
                                p: 3,
                                borderRadius: 4,
                                textAlign: "center",
                                transition: "0.3s",
                                background: "white",
                                border: "1px solid #e0e0e0",
                                height: "100%",                // ⭐ สำคัญ
                                display: "flex",               // ⭐ ทำให้ flex layout
                                flexDirection: "column",       // ⭐ เรียงด้านบน → ล่าง
                                justifyContent: "space-between", // ⭐ ให้เนื้อหากระจายสมดุล
                                "&:hover": {
                                    transform: "translateY(-6px)",
                                    boxShadow: "0 6px 25px rgba(0,0,0,0.12)",
                                    borderColor: "#b39ddb",
                                },
                            }}
                        >
                            <Avatar
                                src={member.img}
                                sx={{
                                    width: 90,
                                    height: 90,
                                    mx: "auto",
                                    mb: 2,
                                    border: "3px solid #e0e0e0",
                                }}
                            />

                            <CardContent>
                                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                                    {member.name}
                                </Typography>

                                <Typography
                                    sx={{
                                        color: "#5e35b1",
                                        mb: 1,
                                        fontWeight: 600,
                                    }}
                                >
                                    {member.role}
                                </Typography>

                                <Typography
                                    sx={{
                                        color: "text.secondary",
                                        fontSize: 14,
                                    }}
                                >
                                    "{member.quote}"
                                </Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                ))}
            </Grid>
        </AuthLayout>
    );
}
