import {
    AppBar,
    Toolbar,
    IconButton,
    Typography,
    Box,
    Button,
    Drawer,
    List,
    ListItem,
    ListItemButton,
    ListItemText,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import { usePage, Link, router } from "@inertiajs/react";
import { useState } from "react";
import { logout } from "@/routes/auth";
import NotificationBell from "@/components/NotificationBell";
import { profile } from "@/routes/auth/update";
import { useFeedbackUrl } from "@/components/FeedbackPrompt";

export default function Navbar() {
    const [open, setOpen] = useState(false);
    const { auth } = usePage().props as any;
    const user = auth?.user;
    // /admin เป็นของ Filament ไม่ใช่หน้า Inertia จึงต้องโหลดใหม่ทั้งหน้า (ใช้ <a> ไม่ใช่ Link)
    const isAdmin = user?.role === 'admin';
    const student = auth?.studentAccount;
    const [confirmOpen, setConfirmOpen] = useState(false);
    const feedbackUrl = useFeedbackUrl();

    // แถบเดียวกันใช้ทั้งหน้าครูและหน้านักเรียน
    const account = user
        ? { name: user.name, detail: user.email, home: "/forms", profileHref: profile().url, logoutUrl: logout().url }
        : student
          ? {
                name: `${student.first_name} ${student.last_name}`,
                detail: `เลขประจำตัว ${student.student_number}`,
                home: "/student",
                profileHref: "/student",
                logoutUrl: "/student/logout",
            }
          : null;
    const home = account?.home ?? "/forms";

    const handleLogout = () => account && router.post(account.logoutUrl);

    // นักเรียนไม่มีปุ่ม "กลับไปหน้าหลัก": โลโก้กดกลับหน้าหลักได้ และหน้ารายวิชามีปุ่ม "หน้าหลัก" อยู่แล้ว
    const menuItems = user
        ? [
              { label: "แบบทดสอบ", href: home, Icon: HomeRoundedIcon },
              { label: "รายวิชา", href: "/courses", Icon: MenuBookRoundedIcon },
          ]
        : [];

    return (
        <>
            <AppBar
                position="static"
                elevation={0}
                sx={{
                    backgroundColor: "white",
                    color: "#222",
                    borderBottom: "1px solid #eee",
                }}
            >
                <Toolbar
                    sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        height: 72,
                    }}
                >
                    <Link href={home} style={{ textDecoration: "none", color: "inherit" }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <img
                                src="/logo.jpg"
                                alt="Logo"
                                style={{
                                    width: 45,
                                    height: 45,
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                }}
                            />
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>
                                ระบบแบบทดสอบออนไลน์
                            </Typography>
                        </Box>
                    </Link>

                    <Box
                        sx={{
                            display: { xs: "none", md: "flex" },
                            alignItems: "center",
                            gap: 1.5,
                        }}
                    >
                        {menuItems.map((item) => (
                            <Button
                                key={item.href}
                                component={Link}
                                href={item.href}
                                variant="outlined"
                                startIcon={<item.Icon />}
                                sx={{
                                    fontWeight: 600,
                                    color: "#1976d2",
                                    borderColor: "rgba(25, 118, 210, 0.35)",
                                    borderRadius: 2,
                                    px: 2,
                                    py: 0.75,
                                    textTransform: "none",
                                    fontSize: "0.95rem",
                                    "&:hover": {
                                        borderColor: "#1976d2",
                                        backgroundColor: "rgba(25, 118, 210, 0.06)",
                                    },
                                }}
                            >
                                {item.label}
                            </Button>
                        ))}

                        {feedbackUrl && (
                            <Button
                                component="a"
                                href={feedbackUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="contained"
                                color="secondary"
                                disableElevation
                                startIcon={<RateReviewOutlinedIcon />}
                                sx={{
                                    fontWeight: 600,
                                    borderRadius: 2,
                                    px: 2,
                                    py: 0.75,
                                    textTransform: "none",
                                    fontSize: "0.95rem",
                                }}
                            >
                                แบบสอบถาม
                            </Button>
                        )}

                        {isAdmin && (
                            <Button
                                component="a"
                                href="/admin"
                                variant="outlined"
                                startIcon={<AdminPanelSettingsIcon />}
                                sx={{
                                    fontWeight: 600,
                                    borderRadius: 2,
                                    px: 2,
                                    py: 0.75,
                                    textTransform: "none",
                                    fontSize: "0.95rem",
                                }}
                            >
                                ผู้ดูแลระบบ
                            </Button>
                        )}

                        {account && (
                            <Box sx={{ display: "flex", alignItems: "center", ml: 2, gap: 1 }}>
                                <NotificationBell />
                                <Link href={account.profileHref} style={{ textDecoration: "none", color: "inherit" }}>
                                    <Box sx={{ textAlign: "right", lineHeight: 1.2 }}>
                                        <Typography sx={{ fontWeight: 600, fontSize: "0.95rem" }}>
                                            {account.name}
                                        </Typography>
                                        <Typography sx={{ fontSize: "0.8rem", color: "gray" }}>
                                            {account.detail}
                                        </Typography>
                                    </Box>
                                </Link>
                                <IconButton
                                    onClick={() => setConfirmOpen(true)}
                                    sx={{ color: "#777", "&:hover": { color: "#d32f2f" } }}
                                >
                                    <LogoutIcon fontSize="small" />
                                </IconButton>
                            </Box>
                        )}
                    </Box>

                    <Box sx={{ display: { xs: "flex", md: "none" }, alignItems: "center" }}>
                        {account && <NotificationBell />}
                        <IconButton onClick={() => setOpen(true)}>
                            <MenuIcon sx={{ fontSize: 30 }} />
                        </IconButton>
                    </Box>
                </Toolbar>
            </AppBar>

            <Drawer anchor="left" open={open} onClose={() => setOpen(false)}>
                <Box sx={{ width: 240 }}>
                    <List>
                        {account && (
                            <Link href={account.profileHref} style={{ textDecoration: "none", color: "inherit" }}>
                                <Box sx={{ p: 2, pb: 1 }}>
                                    <Typography sx={{ fontWeight: 700 }}>{account.name}</Typography>
                                    <Typography sx={{ color: "gray", fontSize: "0.85rem" }}>
                                        {account.detail}
                                    </Typography>
                                </Box>
                            </Link>
                        )}

                        {menuItems.map((item) => (
                            <ListItem key={item.href} disablePadding>
                                <ListItemButton
                                    component={Link}
                                    href={item.href}
                                    onClick={() => setOpen(false)}
                                >
                                    <item.Icon
                                        fontSize="small"
                                        style={{ marginRight: 10, color: "#1976d2" }}
                                    />
                                    <ListItemText primary={item.label} />
                                </ListItemButton>
                            </ListItem>
                        ))}

                        {isAdmin && (
                            <ListItem disablePadding>
                                <ListItemButton component="a" href="/admin" onClick={() => setOpen(false)}>
                                    <AdminPanelSettingsIcon
                                        fontSize="small"
                                        style={{ marginRight: 10, color: "#1976d2" }}
                                    />
                                    <ListItemText primary="ผู้ดูแลระบบ" />
                                </ListItemButton>
                            </ListItem>
                        )}

                        {feedbackUrl && (
                            <ListItem disablePadding>
                                <ListItemButton
                                    component="a"
                                    href={feedbackUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setOpen(false)}
                                >
                                    <RateReviewOutlinedIcon
                                        fontSize="small"
                                        style={{ marginRight: 10, color: "#9c27b0" }}
                                    />
                                    <ListItemText primary="ทำแบบสอบถาม" />
                                </ListItemButton>
                            </ListItem>
                        )}

                        {account && (
                            <ListItem disablePadding>
                                <ListItemButton onClick={() => setConfirmOpen(true)}>
                                    <LogoutIcon
                                        fontSize="small"
                                        style={{ marginRight: 10, color: "#d32f2f" }}
                                    />
                                    <ListItemText primary="ออกจากระบบ" />
                                </ListItemButton>
                            </ListItem>
                        )}
                    </List>
                </Box>
            </Drawer>

            <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
                <DialogTitle>ยืนยันการออกจากระบบ</DialogTitle>

                <DialogContent>คุณต้องการออกจากระบบใช่หรือไม่?</DialogContent>

                <DialogActions>
                    <Button onClick={() => setConfirmOpen(false)}>ยกเลิก</Button>

                    <Button onClick={handleLogout} color="error" variant="contained">
                        ออกจากระบบ
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
