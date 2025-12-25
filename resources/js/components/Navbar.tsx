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
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import { usePage, Link, router } from "@inertiajs/react";
import { useState } from "react";
import { logout } from '@/routes/auth';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions
} from "@mui/material";
import { profile } from "@/routes/auth/update";

export default function Navbar() {
    const [open, setOpen] = useState(false);
    const { auth } = usePage().props;
    const user = auth?.user;
    const [confirmOpen, setConfirmOpen] = useState(false);

    const handleLogout = () => router.post(logout().url);

    const menuItems = [
        { label: "สร้างแบบทดสอบ", href: "/forms" },
        // { label: "ผู้จัดทำ", href: "/about" },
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
                    {/* Logo + Title */}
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

                    {/* Desktop Menu */}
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
                                sx={{
                                    fontWeight: 500,
                                    color: "#444",
                                    textTransform: "none",
                                    fontSize: "1rem",
                                    "&:hover": {
                                        color: "#1976d2",
                                        backgroundColor: "transparent",
                                    },
                                }}
                            >
                                {item.label}
                            </Button>
                        ))}

                        {/* Ultra minimal user info */}
                        {user && (

                            <Box sx={{ display: "flex", alignItems: "center", ml: 2, gap: 1 }}>
                                <Link href={profile().url}>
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

                    {/* Mobile Hamburger */}
                    <IconButton
                        sx={{ display: { xs: "block", md: "none" } }}
                        onClick={() => setOpen(true)}
                    >
                        <MenuIcon sx={{ fontSize: 30 }} />
                    </IconButton>
                </Toolbar>
            </AppBar >

            {/* Mobile Drawer */}
            < Drawer anchor="left" open={open} onClose={() => setOpen(false)
            }>
                <Box sx={{ width: 240 }}>
                    <List>
                        {user && (
                            <Link href={profile().url}>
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
                                    <ListItemText primary={item.label} />
                                </ListItemButton>
                            </ListItem>
                        ))}

                        {/* Logout */}
                        {user && (
                            <ListItem disablePadding>
                                <ListItemButton onClick={() => setConfirmOpen(true)}>
                                    <LogoutIcon fontSize="small" style={{ marginRight: 10, color: "#d32f2f" }} />
                                    <ListItemText primary="ออกจากระบบ" />
                                </ListItemButton>

                            </ListItem>
                        )}
                    </List>
                </Box>
            </Drawer >
            <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
                <DialogTitle>ยืนยันการออกจากระบบ</DialogTitle>

                <DialogContent>
                    คุณต้องการออกจากระบบใช่หรือไม่?
                </DialogContent>

                <DialogActions>
                    <Button onClick={() => setConfirmOpen(false)}>
                        ยกเลิก
                    </Button>

                    <Button
                        onClick={handleLogout}
                        color="error"
                        variant="contained"
                    >
                        ออกจากระบบ
                    </Button>
                </DialogActions>
            </Dialog>

        </>
    );
}
