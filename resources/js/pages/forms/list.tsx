// pages/forms/FormListPage.jsx
import {
    Box,
    Paper,
    Typography,
    Stack,
    Grid,
    Pagination,
    Menu,
    MenuItem,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    CircularProgress,
} from '@mui/material';

import AuthLayout from "@/layouts/AuthLayout";
import { Link, router } from "@inertiajs/react";
import { useState } from "react";
import FormCard from "@/components/forms/list/FormCard";
import FormSearch from "@/components/forms/list/FormSearch";
import useFormList from "@/hooks/useFormList";
import { destroy } from "@/actions/App/Http/Controllers/FormController";

export default function FormListPage({ forms }) {
    console.log(forms);
    const {
        search,
        setSearch,
        loading,
        handlePageChange,
    } = useFormList(forms);

    const [menuAnchor, setMenuAnchor] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    const openMenu = (event, id) => {
        setMenuAnchor(event.currentTarget);
        setSelectedId(id);
    };

    const closeMenu = () => {
        setMenuAnchor(null);
        setSelectedId(null);
    };

    const confirmDelete = () => {
        router.delete(destroy(selectedId).url, {
            onFinish: () => {
                setConfirmOpen(false);
                closeMenu();
            },
        });
    };

    return (
        <AuthLayout>
            <Paper
                elevation={3}
                sx={{ p: 3, mb: 3, borderTop: "6px solid #673ab7", borderRadius: 3 }}
            >
                <Stack
                    direction={{ xs: "column", md: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "flex-start", md: "center" }}
                    spacing={2}
                >
                    <Box>
                        <Typography variant="h5" sx={{ fontWeight: 600 }}>
                            รายการแบบทดสอบทั้งหมด
                        </Typography>
                        <Typography sx={{ color: "text.secondary" }}>
                            จัดการแบบแบบทดสอบที่คุณสร้างไว้ทั้งหมดในระบบ
                        </Typography>
                    </Box>

                    <Link href="/forms/create">
                        <Button variant="contained" sx={{ borderRadius: 2, px: 3 }}>
                            + เพิ่มแบบทดสอบใหม่
                        </Button>
                    </Link>
                </Stack>
            </Paper>

            {/* 🔍 Search Box */}
            <FormSearch search={search} setSearch={setSearch} />

            <Grid container spacing={3}>
                {forms.data.length === 0 && !loading && (
                    <Box
                        sx={{
                            width: "100%",
                            height: "100%",
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                            color: "#888",
                            fontSize: "1.1rem",
                        }}
                    >
                        <Typography>ไม่มีแบบทดสอบ</Typography>
                    </Box>
                )}
                {loading && (
                    <Box
                        sx={{
                            top: 0,
                            left: 0,
                            width: "100%",
                            height: "100%",
                            bgcolor: "rgba(255,255,255,0.6)",
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                            zIndex: 10,
                            borderRadius: 2,
                        }}
                    >
                        <CircularProgress size={40} />
                    </Box>
                )}
                {forms.data.map((f) => (
                    <Grid item xs={12} sm={6} md={4} key={f.id}>
                        <FormCard f={f} openMenu={openMenu} />
                    </Grid>
                ))}


            </Grid>

            {/* 📌 Paginate ใต้สุดชัดเจน */}
            <Stack direction="row" justifyContent="center" sx={{ my: 4 }}>
                <Pagination
                    count={forms.last_page}
                    page={forms.current_page}
                    onChange={handlePageChange}
                    color="primary"
                    shape="rounded"
                />
            </Stack>

            {/* MENU */}
            <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={closeMenu}>
                <Link href={`/forms/${selectedId}/edit`} style={{ textDecoration: "none" }}>
                    <MenuItem>เปิด</MenuItem>
                </Link>
                <MenuItem onClick={() => setConfirmOpen(true)}>ลบ</MenuItem>
            </Menu>

            {/* Confirm Delete */}
            <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
                <DialogTitle>ลบแบบทดสอบนี้หรือไม่?</DialogTitle>
                <DialogContent>
                    <Typography>การลบไม่สามารถกู้คืนได้</Typography>
                </DialogContent>

                <DialogActions>
                    <Button onClick={() => setConfirmOpen(false)}>ยกเลิก</Button>
                    <Button color="error" onClick={confirmDelete}>ลบ</Button>
                </DialogActions>
            </Dialog>
        </AuthLayout>
    );
}
