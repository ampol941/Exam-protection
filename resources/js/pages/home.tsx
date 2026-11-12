import { useState } from "react";
import {
    Box,
    Container,
    Typography,
    Button,
    Paper,
    Grid,
    AppBar,
    Toolbar,
    Link,
    Divider,
    List,
    ListItem,
    ListItemIcon,
    ListItemText,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    IconButton,
    Drawer,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import {
    ExpandMore,
    Lock,
    School,
    Google,
    ContentPaste,
    Share,
    CheckCircleOutline,
    Menu as MenuIcon,
    Close as CloseIcon,
} from "@mui/icons-material";
import { router } from "@inertiajs/react";

export default function LandingPage() {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("md"));

    const googleFormTips = [
        {
            icon: <ContentPaste />,
            title: "วางลิงก์เพื่อนำเข้า",
            description:
                "ในหน้าสร้างข้อสอบ กดนำเข้าจาก Google Form แล้ววางลิงก์ ระบบจะดึงคำถามมาให้",
        },
        {
            icon: <Share />,
            title: "เปิดแชร์ฟอร์มก่อน",
            description: 'ตั้งค่าแบบฟอร์มให้ "ทุกคนที่มีลิงก์" เข้าถึงได้ ระบบจึงจะดึงข้อมูลได้',
        },
        {
            icon: <CheckCircleOutline />,
            title: "ตรวจและเลือกเฉลย",
            description: "ตรวจคำถาม แล้วเลือกเฉลยให้ครบทุกข้อก่อนบันทึกข้อสอบ",
        },
    ];

    const faqs = [
        {
            question: "FormGuard คืออะไร?",
            answer: "FormGuard เป็นแพลตฟอร์มจัดสอบออนไลน์ที่มีระบบป้องกันการทุจริตในตัว ช่วยให้ครูและอาจารย์สามารถจัดสอบออนไลน์ได้อย่างมั่นใจว่าผลการสอบมีความน่าเชื่อถือ",
        },
        {
            question: "นำเข้าข้อสอบจาก Google Form ได้อย่างไร?",
            answer: "วางลิงก์ Google Form ในหน้าสร้างข้อสอบได้เลย โดยตั้งค่าแบบฟอร์มให้ทุกคนที่มีลิงก์เข้าถึงได้ จากนั้นตรวจคำถามและเลือกเฉลยก่อนบันทึก",
        },
        {
            question: "ข้อมูลของฉันปลอดภัยหรือไม่?",
            answer: "เราให้ความสำคัญกับความเป็นส่วนตัวของข้อมูล โดยจัดเก็บข้อมูลอย่างปลอดภัยและไม่แชร์ข้อมูลส่วนตัวของคุณกับบุคคลที่สาม ดูรายละเอียดเพิ่มเติมได้ที่นโยบายความเป็นส่วนตัว",
        },

    ];

    const steps = [
        {
            step: 1,
            title: "ลงชื่อเข้าใช้",
            description: "ลงชื่อเข้าใช้ด้วยบัญชีของเรา",
        },
        {
            step: 2,
            title: "สร้างข้อสอบ",
            description: "สร้างข้อสอบใหม่หรือนำเข้าจาก Google Forms",
        },
        {
            step: 3,
            title: "จัดรอบสอบ",
            description: "สร้างรอบสอบและส่งลิงก์ให้นักเรียน",
        },
        {
            step: 4,
            title: "ดูผลสอบ",
            description: "ดูผลสอบและรายงานการทุจริตแบบ Real-time",
        },
    ];

    const handleMobileMenuClose = () => {
        setMobileMenuOpen(false);
    };

    const mobileDrawer = (
        <Drawer
            anchor="right"
            open={mobileMenuOpen}
            onClose={handleMobileMenuClose}
            PaperProps={{
                sx: {
                    width: "80%",
                    maxWidth: 300,
                    pt: 2,
                },
            }}
        >
            <Box sx={{ px: 2 }}>
                <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 2 }}>
                    <IconButton onClick={handleMobileMenuClose}>
                        <CloseIcon />
                    </IconButton>
                </Box>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <Button
                        href="#how-it-works"
                        onClick={handleMobileMenuClose}
                        sx={{
                            color: "text.secondary",
                            justifyContent: "flex-start",
                            py: 1.5,
                        }}
                    >
                        วิธีใช้งาน
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={<Lock />}
                        onClick={() => {
                            handleMobileMenuClose();
                            router.visit("/auth/login");
                        }}
                        sx={{
                            borderRadius: 2,
                            textTransform: "none",
                            py: 1.5,
                        }}
                    >
                        เข้าสู่ระบบสำหรับครู
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<School />}
                        onClick={() => {
                            handleMobileMenuClose();
                            router.visit("/student/login");
                        }}
                        sx={{ py: 1.5, borderRadius: 2 }}
                    >
                        เข้าสู่ระบบสำหรับนักเรียน
                    </Button>
                </Box>
            </Box>
        </Drawer>
    );

    return (
        <Box sx={{ minHeight: "100vh", bgcolor: "#fafafa", overflowX: "hidden" }}>

            <AppBar
                position="sticky"
                elevation={0}
                sx={{
                    bgcolor: "white",
                    borderBottom: "1px solid #e0e0e0",
                }}
            > 
                <Toolbar
                    sx={{
                        justifyContent: "space-between",
                        px: { xs: 2, sm: 3 },
                        minHeight: { xs: 56, sm: 64 },
                    }}
                >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <Box
                            component="img"
                            src="/logo.jpg"
                            alt="FormGuard Logo"
                            sx={{ width: { xs: 32, sm: 40 }, height: "auto" }}
                        />
                        <Typography
                            variant="h6"
                            sx={{
                                color: "#1976d2",
                                fontWeight: 700,
                                fontSize: { xs: "1rem", sm: "1.25rem" },
                            }}
                        >
                            FormGuard
                        </Typography>
                    </Box>


                    {!isMobile && (
                        <Box sx={{ display: "flex", gap: 2 }}>
                            <Button
                                href="#how-it-works"
                                sx={{ color: "text.secondary" }}
                            >
                                วิธีใช้งาน
                            </Button>
                            <Button
                                variant="contained"
                                startIcon={<Lock />}
                                onClick={() => router.visit("/auth/login")}
                                sx={{
                                    borderRadius: 2,
                                    textTransform: "none",
                                    px: 3,
                                }}
                            >
                                เข้าสู่ระบบสำหรับครู
                            </Button>
                            <Button
                                variant="outlined"
                                startIcon={<School />}
                                onClick={() => router.visit("/student/login")}
                                sx={{ borderRadius: 2, textTransform: "none", px: 3 }}
                            >
                                เข้าสู่ระบบสำหรับนักเรียน
                            </Button>
                        </Box>
                    )}


                    {isMobile && (
                        <IconButton
                            onClick={() => setMobileMenuOpen(true)}
                            sx={{ color: "#1976d2" }}
                        >
                            <MenuIcon />
                        </IconButton>
                    )}
                </Toolbar>
            </AppBar>


            {mobileDrawer}


            <Box
                sx={{
                    background:
                        "linear-gradient(135deg, #1976d2 0%, #1565c0 50%, #0d47a1 100%)",
                    color: "white",
                    py: { xs: 6, sm: 8, md: 12 },
                    position: "relative",
                    overflow: "hidden",
                }}
            >

                <Box
                    sx={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        opacity: 0.1,
                        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
                    }}
                />
                <Container maxWidth="lg" sx={{ position: "relative", px: { xs: 3, sm: 4 } }}>
                    <Box sx={{ textAlign: "center", maxWidth: 700, mx: "auto" }}>
                        <Typography
                            variant="h2"
                            sx={{
                                fontWeight: 800,
                                mb: 2,
                                fontSize: { xs: "1.75rem", sm: "2.25rem", md: "3rem", lg: "3.5rem" },
                                lineHeight: 1.2,
                            }}
                        >
                            ระบบจัดสอบออนไลน์
                            <br />
                            ที่เชื่อถือได้
                        </Typography>
                        <Typography
                            variant="h5"
                            sx={{
                                mb: { xs: 3, md: 4 },
                                opacity: 0.9,
                                fontWeight: 400,
                                lineHeight: 1.6,
                                fontSize: { xs: "0.95rem", sm: "1.1rem", md: "1.25rem" },
                            }}
                        >
                            FormGuard ช่วยให้การสอบออนไลน์มีความน่าเชื่อถือ
                            ด้วยระบบป้องกันการทุจริต
                        </Typography>
                        <Box
                            sx={{
                                display: "flex",
                                flexDirection: { xs: "column", sm: "row" },
                                gap: 2,
                                justifyContent: "center",
                                alignItems: "center",
                            }}
                        >
                            <Button
                                variant="contained"
                                size="large"
                                onClick={() => router.visit("/auth/login")}
                                sx={{
                                    bgcolor: "white",
                                    color: "#1976d2",
                                    px: { xs: 4, md: 5 },
                                    py: 1.5,
                                    borderRadius: 2,
                                    fontWeight: 600,
                                    fontSize: { xs: "0.9rem", sm: "1rem" },
                                    width: { xs: "100%", sm: "auto" },
                                    "&:hover": {
                                        bgcolor: "#f5f5f5",
                                    },
                                }}
                            >
                                เริ่มต้นใช้งาน
                            </Button>
                            <Button
                                variant="outlined"
                                size="large"
                                href="#how-it-works"
                                sx={{
                                    borderColor: "white",
                                    color: "white",
                                    px: { xs: 4, md: 5 },
                                    py: 1.5,
                                    borderRadius: 2,
                                    fontSize: { xs: "0.9rem", sm: "1rem" },
                                    width: { xs: "100%", sm: "auto" },
                                    "&:hover": {
                                        borderColor: "white",
                                        bgcolor: "rgba(255,255,255,0.1)",
                                    },
                                }}
                            >
                                ดูวิธีใช้งาน
                            </Button>
                        </Box>
                    </Box>
                </Container>
            </Box>


            <Container maxWidth="lg" sx={{ py: { xs: 5, sm: 6, md: 8 }, px: { xs: 2, sm: 3 } }}>
                <Paper
                    sx={{
                        p: { xs: 3, sm: 4 },
                        borderRadius: { xs: 3, md: 4 },
                        bgcolor: "#e3f2fd",
                        border: "1px solid #90caf9",
                    }}
                >
                    <Typography
                        variant="h4"
                        sx={{
                            fontWeight: 700,
                            mb: 2,
                            textAlign: "center",
                            color: "#1565c0",
                            fontSize: { xs: "1.4rem", sm: "1.75rem", md: "2.125rem" },
                        }}
                    >
                        เกี่ยวกับ FormGuard
                    </Typography>
                    <Typography
                        sx={{
                            textAlign: "center",
                            fontSize: { xs: "0.95rem", sm: "1rem", md: "1.1rem" },
                            lineHeight: 1.8,
                            color: "text.primary",
                            maxWidth: 800,
                            mx: "auto",
                        }}
                    >
                        FormGuard
                        เป็นแพลตฟอร์มจัดสอบออนไลน์ที่ออกแบบมาเพื่อช่วยให้ครูและอาจารย์สามารถจัดสอบได้อย่างมั่นใจ
                        ด้วยระบบป้องกันการทุจริตที่ครอบคลุม การตรวจจับการสลับหน้าจอ
                        การคัดลอกข้อความ
                    </Typography>
                </Paper>
            </Container>


            <Box id="how-it-works" sx={{ py: { xs: 5, sm: 6, md: 8 }, bgcolor: "white" }}>
                <Container maxWidth="sm" sx={{ px: { xs: 3, sm: 4 } }}>
                    <Typography
                        variant="h3"
                        sx={{
                            fontWeight: 700,
                            textAlign: "center",
                            mb: 2,
                            fontSize: { xs: "1.5rem", sm: "2rem", md: "2.5rem" },
                        }}
                    >
                        วิธีใช้งาน
                    </Typography>
                    <Typography
                        sx={{
                            textAlign: "center",
                            color: "text.secondary",
                            mb: { xs: 4, md: 5 },
                            fontSize: { xs: "0.9rem", sm: "1rem" },
                        }}
                    >
                        เริ่มต้นใช้งาน FormGuard ได้ง่ายๆ เพียง 4 ขั้นตอน
                    </Typography>


                    <Box
                        sx={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 3,
                        }}
                    >
                        {steps.map((item) => (
                            <Box
                                key={item.step}
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 3,
                                    p: { xs: 2, sm: 2.5 },
                                    bgcolor: "#f8f9fa",
                                    borderRadius: 3,
                                    border: "1px solid #e9ecef",
                                }}
                            >

                                <Box
                                    sx={{
                                        width: 52,
                                        height: 52,
                                        minWidth: 52,
                                        borderRadius: "50%",
                                        bgcolor: "#1976d2",
                                        color: "white",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        fontSize: 20,
                                        fontWeight: 700,
                                    }}
                                >
                                    {item.step}
                                </Box>


                                <Box>
                                    <Typography
                                        sx={{
                                            fontWeight: 600,
                                            fontSize: { xs: "1rem", sm: "1.1rem" },
                                            mb: 0.5,
                                            color: "#212529",
                                        }}
                                    >
                                        {item.title}
                                    </Typography>
                                    <Typography
                                        sx={{
                                            color: "text.secondary",
                                            fontSize: { xs: "0.875rem", sm: "0.95rem" },
                                            lineHeight: 1.5,
                                        }}
                                    >
                                        {item.description}
                                    </Typography>
                                </Box>
                            </Box>
                        ))}
                    </Box>
                </Container>
            </Box>

            <Box sx={{ py: { xs: 5, sm: 6, md: 8 }, bgcolor: "#fafafa" }}>
                <Container maxWidth="md" sx={{ px: { xs: 2, sm: 3 } }}>
                    <Paper
                        sx={{
                            p: { xs: 3, sm: 4 },
                            borderRadius: { xs: 3, md: 4 },
                            border: "1px solid #e0e0e0",
                        }}
                    >
                        <Box
                            sx={{
                                display: "flex",
                                flexDirection: { xs: "column", sm: "row" },
                                alignItems: { xs: "flex-start", sm: "center" },
                                gap: { xs: 1, sm: 2 },
                                mb: 3,
                            }}
                        >
                            <Google sx={{ fontSize: { xs: 32, sm: 40 }, color: "#4285f4" }} />
                            <Typography
                                variant="h5"
                                sx={{
                                    fontWeight: 600,
                                    fontSize: { xs: "1.1rem", sm: "1.25rem", md: "1.5rem" },
                                }}
                            >
                                นำเข้าข้อสอบจาก Google Form
                            </Typography>
                        </Box>
                        <Typography
                            sx={{
                                mb: 3,
                                color: "text.secondary",
                                fontSize: { xs: "0.9rem", sm: "1rem" },
                            }}
                        >
                            ไม่ต้องสร้างข้อสอบใหม่ทั้งหมด แค่วางลิงก์ Google Form ที่มีอยู่แล้ว
                        </Typography>
                        <List sx={{ p: 0 }}>
                            {googleFormTips.map((item, index) => (
                                <ListItem
                                    key={index}
                                    sx={{
                                        bgcolor: "#f5f5f5",
                                        borderRadius: 2,
                                        mb: 1,
                                        flexDirection: { xs: "column", sm: "row" },
                                        alignItems: { xs: "flex-start", sm: "center" },
                                        py: { xs: 2, sm: 1.5 },
                                        px: { xs: 2, sm: 2 },
                                    }}
                                >
                                    <ListItemIcon
                                        sx={{
                                            color: "#1976d2",
                                            minWidth: { xs: "auto", sm: 56 },
                                            mb: { xs: 1, sm: 0 },
                                        }}
                                    >
                                        {item.icon}
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={
                                            <Typography
                                                fontWeight={600}
                                                sx={{ fontSize: { xs: "0.95rem", sm: "1rem" } }}
                                            >
                                                {item.title}
                                            </Typography>
                                        }
                                        secondary={
                                            <Typography
                                                variant="body2"
                                                color="text.secondary"
                                                sx={{ fontSize: { xs: "0.85rem", sm: "0.875rem" } }}
                                            >
                                                {item.description}
                                            </Typography>
                                        }
                                    />
                                </ListItem>
                            ))}
                        </List>
                    </Paper>
                </Container>
            </Box>


            <Box sx={{ py: { xs: 5, sm: 6, md: 8 }, bgcolor: "white" }}>
                <Container maxWidth="md" sx={{ px: { xs: 2, sm: 3 } }}>
                    <Typography
                        variant="h3"
                        sx={{
                            fontWeight: 700,
                            textAlign: "center",
                            mb: { xs: 3, md: 4 },
                            fontSize: { xs: "1.5rem", sm: "2rem", md: "2.5rem" },
                        }}
                    >
                        คำถามที่พบบ่อย
                    </Typography>
                    {faqs.map((faq, index) => (
                        <Accordion
                            key={index}
                            elevation={0}
                            sx={{
                                mb: 1,
                                border: "1px solid #e0e0e0",
                                borderRadius: "8px !important",
                                "&:before": { display: "none" },
                                "&.Mui-expanded": { mb: 1 },
                            }}
                        >
                            <AccordionSummary
                                expandIcon={<ExpandMore />}
                                sx={{
                                    py: { xs: 0.5, sm: 1 },
                                    px: { xs: 2, sm: 3 },
                                }}
                            >
                                <Typography
                                    fontWeight={600}
                                    sx={{ fontSize: { xs: "0.9rem", sm: "1rem" } }}
                                >
                                    {faq.question}
                                </Typography>
                            </AccordionSummary>
                            <AccordionDetails
                                sx={{
                                    px: { xs: 2, sm: 3 },
                                    pb: { xs: 2, sm: 3 },
                                }}
                            >
                                <Typography
                                    color="text.secondary"
                                    sx={{
                                        fontSize: { xs: "0.85rem", sm: "0.95rem" },
                                        lineHeight: 1.7,
                                    }}
                                >
                                    {faq.answer}
                                </Typography>
                            </AccordionDetails>
                        </Accordion>
                    ))}
                </Container>
            </Box>


            <Box
                sx={{
                    py: { xs: 6, sm: 7, md: 8 },
                    background:
                        "linear-gradient(135deg, #1976d2 0%, #0d47a1 100%)",
                    color: "white",
                }}
            >
                <Container maxWidth="md" sx={{ textAlign: "center", px: { xs: 3, sm: 4 } }}>
                    <Typography
                        variant="h4"
                        sx={{
                            fontWeight: 700,
                            mb: 2,
                            fontSize: { xs: "1.3rem", sm: "1.75rem", md: "2.125rem" },
                            lineHeight: 1.3,
                        }}
                    >
                        พร้อมเริ่มต้นจัดสอบออนไลน์แล้วหรือยัง?
                    </Typography>
                    <Typography
                        sx={{
                            mb: { xs: 3, md: 4 },
                            opacity: 0.9,
                            fontSize: { xs: "0.9rem", sm: "1rem" },
                        }}
                    >
                        เข้าสู่ระบบวันนี้และเริ่มสร้างข้อสอบที่น่าเชื่อถือได้ทันที
                    </Typography>
                    <Button
                        variant="contained"
                        size="large"
                        onClick={() => router.visit("/auth/login")}
                        sx={{
                            bgcolor: "white",
                            color: "#1976d2",
                            px: { xs: 4, md: 6 },
                            py: 1.5,
                            borderRadius: 2,
                            fontWeight: 600,
                            fontSize: { xs: "0.95rem", md: "1.1rem" },
                            "&:hover": {
                                bgcolor: "#f5f5f5",
                            },
                        }}
                    >
                        เข้าสู่ระบบสำหรับครู
                    </Button>
                    <Button
                        variant="outlined"
                        size="large"
                        onClick={() => router.visit("/student/login")}
                        sx={{
                            ml: { xs: 0, sm: 2 },
                            mt: { xs: 2, sm: 0 },
                            color: "white",
                            borderColor: "rgba(255,255,255,0.7)",
                            px: { xs: 4, md: 6 },
                            py: 1.5,
                            borderRadius: 2,
                            fontWeight: 600,
                            fontSize: { xs: "0.95rem", md: "1.1rem" },
                            "&:hover": { borderColor: "white", bgcolor: "rgba(255,255,255,0.1)" },
                        }}
                    >
                        เข้าสู่ระบบสำหรับนักเรียน
                    </Button>
                </Container>
            </Box>


            <Box sx={{ py: { xs: 4, md: 5 }, bgcolor: "#263238", color: "white" }}>
                <Container maxWidth="lg" sx={{ px: { xs: 3, sm: 4 } }}>
                    <Grid container spacing={{ xs: 3, md: 4 }}>
                        <Grid item xs={12} md={4}>
                            <Box
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 1,
                                    mb: 2,
                                }}
                            >
                                <Box
                                    component="img"
                                    src="/logo.jpg"
                                    alt="FormGuard"
                                    sx={{
                                        width: { xs: 32, sm: 40 },
                                        height: "auto",
                                        borderRadius: 1,
                                    }}
                                />
                                <Typography
                                    variant="h6"
                                    fontWeight={700}
                                    sx={{ fontSize: { xs: "1rem", sm: "1.25rem" } }}
                                >
                                    FormGuard
                                </Typography>
                            </Box>
                            <Typography
                                variant="body2"
                                sx={{
                                    opacity: 0.7,
                                    mb: 2,
                                    fontSize: { xs: "0.85rem", sm: "0.875rem" },
                                    lineHeight: 1.6,
                                }}
                            >
                                ระบบจัดสอบออนไลน์พร้อมระบบป้องกันการทุจริต
                                ช่วยให้การสอบออนไลน์มีความน่าเชื่อถือ
                            </Typography>
                        </Grid>
                        <Grid item xs={6} md={4}>
                            <Typography
                                variant="subtitle1"
                                fontWeight={600}
                                sx={{
                                    mb: { xs: 1.5, sm: 2 },
                                    fontSize: { xs: "0.9rem", sm: "1rem" },
                                }}
                            >
                                ลิงก์ที่เกี่ยวข้อง
                            </Typography>
                            <Box
                                sx={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: { xs: 0.5, sm: 1 },
                                }}
                            >
                                <Link
                                    href="/privacy-policy"
                                    color="inherit"
                                    sx={{
                                        opacity: 0.7,
                                        fontSize: { xs: "0.85rem", sm: "0.875rem" },
                                        textDecoration: "none",
                                        "&:hover": { opacity: 1 },
                                    }}
                                >
                                    นโยบายความเป็นส่วนตัว
                                </Link>
                                <Link
                                    href="/terms-of-service"
                                    color="inherit"
                                    sx={{
                                        opacity: 0.7,
                                        fontSize: { xs: "0.85rem", sm: "0.875rem" },
                                        textDecoration: "none",
                                        "&:hover": { opacity: 1 },
                                    }}
                                >
                                    ข้อกำหนดการใช้งาน
                                </Link>
                            </Box>
                        </Grid>
                        <Grid item xs={6} md={4}>
                            <Typography
                                variant="subtitle1"
                                fontWeight={600}
                                sx={{
                                    mb: { xs: 1.5, sm: 2 },
                                    fontSize: { xs: "0.9rem", sm: "1rem" },
                                }}
                            >
                                ติดต่อเรา
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    opacity: 0.7,
                                    fontSize: { xs: "0.85rem", sm: "0.875rem" },
                                    lineHeight: 1.6,
                                }}
                            >
                                หากมีคำถามหรือข้อเสนอแนะ
                                <br />
                                กรุณาติดต่อทีมงานได้ที่ไลน์
                                <br />
                                <strong>ampolexe</strong>
                            </Typography>
                        </Grid>
                    </Grid>
                    <Divider sx={{ my: 3, borderColor: "rgba(255,255,255,0.1)" }} />
                    <Typography
                        variant="body2"
                        sx={{
                            textAlign: "center",
                            opacity: 0.5,
                            fontSize: { xs: "0.75rem", sm: "0.875rem" },
                        }}
                    >
                        © 2026 FormGuard. All rights reserved.
                    </Typography>
                </Container>
            </Box>
        </Box>
    );
}