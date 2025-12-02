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
import { useState } from "react";
import { Link } from '@inertiajs/react';

export default function Navbar() {
    const [open, setOpen] = useState(false);

    const menuItems = [
        { label: "ฟอร์ม", href: "/forms" },
        { label: "ผู้จัดทำ", href: "/about" },
    ];

    return (
        <>
            <AppBar
                position="static"
                elevation={1}
                sx={{
                    backgroundColor: "white",
                    color: "#333",
                    px: 2,
                }}
            >
                <Toolbar
                    sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        height: 70
                    }}
                >
                    {/* Logo + Title */}
                    <Link href="/forms" style={{ textDecoration: "none", color: "inherit" }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <img
                                src="/logo.jpg"
                                alt="Logo"
                                style={{ width: 50, height: 50, borderRadius: "50%", objectFit: "cover" }}
                            />
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>
                                ระบบแบบทดสอบออนไลน์
                            </Typography>
                        </Box>
                    </Link>

                    {/* Desktop Menu */}
                    <Box sx={{ display: { xs: "none", md: "flex" }, gap: 3 }}>
                        {menuItems.map((item) => (
                            <Button
                                key={item.href}
                                href={item.href}
                                component={Link}
                                sx={{
                                    fontWeight: 600,
                                    fontSize: "1rem",
                                    textTransform: "none",
                                    color: "#333",
                                    "&:hover": { color: "#1976d2" }
                                }}
                            >
                                {item.label}
                            </Button>
                        ))}
                    </Box>

                    {/* Mobile Hamburger */}
                    <IconButton
                        sx={{ display: { xs: "block", md: "none" } }}
                        onClick={() => setOpen(true)}
                    >
                        <MenuIcon sx={{ fontSize: 30 }} />
                    </IconButton>
                </Toolbar>
            </AppBar>

            {/* Mobile Drawer */}
            <Drawer anchor="left" open={open} onClose={() => setOpen(false)}>
                <Box sx={{ width: 240 }}>
                    <List>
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
                    </List>
                </Box>
            </Drawer>
        </>
    );
}
