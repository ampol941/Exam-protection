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
import { usePage, Link, router } from "@inertiajs/react";
import { useState } from "react";
import { logout } from "@/routes/auth";
import { profile } from "@/routes/auth/update";

export default function Navbar() {
    const [open, setOpen] = useState(false);
    const { auth } = usePage().props as any;
    const user = auth?.user;
    const [confirmOpen, setConfirmOpen] = useState(false);

    const handleLogout = () => router.post(logout().url);

    const menuItems = [
        { label: "กลับไปหน้าหลัก", href: "/forms" },
    ];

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
                    <Link href="/forms" style={{ textDecoration: "none", color: "inherit" }}>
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
                            gap: 3,
                        }}
                    >
                        {menuItems.map((item) => (
                            <Button
                                key={item.href}
                                component={Link}
                                href={item.href}
                                variant="outlined"
                                startIcon={<HomeRoundedIcon />}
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

                        {user && (
                            <Box sx={{ display: "flex", alignItems: "center", ml: 2, gap: 1 }}>
                                <Link href={profile().url} style={{ textDecoration: "none", color: "inherit" }}>
                                    <Box sx={{ textAlign: "right", lineHeight: 1.2 }}>
                                        <Typography sx={{ fontWeight: 600, fontSize: "0.95rem" }}>
                                            {user.name}
                                        </Typography>
                                        <Typography sx={{ fontSize: "0.8rem", color: "gray" }}>
                                            {user.email}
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

                    <IconButton
                        sx={{ display: { xs: "block", md: "none" } }}
                        onClick={() => setOpen(true)}
                    >
                        <MenuIcon sx={{ fontSize: 30 }} />
                    </IconButton>
                </Toolbar>
            </AppBar>

            <Drawer anchor="left" open={open} onClose={() => setOpen(false)}>
                <Box sx={{ width: 240 }}>
                    <List>
                        {user && (
                            <Link href={profile().url} style={{ textDecoration: "none", color: "inherit" }}>
                                <Box sx={{ p: 2, pb: 1 }}>
                                    <Typography sx={{ fontWeight: 700 }}>{user.name}</Typography>
                                    <Typography sx={{ color: "gray", fontSize: "0.85rem" }}>
                                        {user.email}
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
                                    <HomeRoundedIcon
                                        fontSize="small"
                                        style={{ marginRight: 10, color: "#1976d2" }}
                                    />
                                    <ListItemText primary={item.label} />
                                </ListItemButton>
                            </ListItem>
                        ))}

                        {user && (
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
