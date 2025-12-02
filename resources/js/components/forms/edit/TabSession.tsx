import { Box, Button, Pagination, Stack, Typography, Divider, Paper } from '@mui/material';
import useSessionForm from "@/hooks/useSessionForm";
import CreateSessionDialog from "@/components/forms/edit/tabSession/CreateSessionDialog";
import SessionCard from "@/components/forms/edit/tabSession/SessionCard";
import { router } from '@inertiajs/react';
import { TextField } from "@mui/material";
import { useEffect, useState } from 'react';
import { Backdrop, CircularProgress } from "@mui/material";

export default function TabSession({ id, exams, tab }) {
    const form = useSessionForm(id);

    const [search, setSearch] = useState(exams?.query?.search ?? "");
    const [debounceSearch, setDebounceSearch] = useState(search);
    const [loading, setLoading] = useState(false);

    const handlePageChange = (e, page) => {
        router.get(
            "",
            { search: debounceSearch, page, tab },
            {
                preserveScroll: true,
                preserveState: true,
            }
        );
    };
    useEffect(() => {
        const timer = setTimeout(() => setDebounceSearch(search), 500);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        const unbindStart = router.on('start', () => setLoading(true));
        const unbindFinish = router.on('finish', () => setLoading(false));

        return () => {
            unbindStart();
            unbindFinish();
        };
    }, []);



    useEffect(() => {
        router.get(
            "",
            { search: debounceSearch, page: 1, tab },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    }, [debounceSearch]);

    const totalSessions = exams.total;
    const currentPage = exams.current_page;
    const totalPages = exams.last_page;

    return (
        <Box sx={{ mt: 2, p: { xs: 2, md: 3 } }}>

            {/* --- Header Section --- */}
            <Paper
                elevation={0}
                sx={{
                    p: 2,
                    mb: 2,
                    borderRadius: 3,
                    bgcolor: "#fafafa",
                    border: "1px solid #e0e0e0",
                }}
            >
                <Stack
                    direction={{ xs: "column", md: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "flex-start", md: "center" }}
                    spacing={1}
                >
                    <Box>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                            รอบการสอบทั้งหมด
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {totalSessions} รอบ • หน้า {currentPage} / {totalPages}
                        </Typography>
                    </Box>
                    <TextField
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="ค้นหารอบสอบ เช่น รอบที่ 1"
                        size="small"
                        sx={{ width: "100%", maxWidth: 350 }}
                    />

                    <Button
                        variant="contained"
                        color="secondary"
                        sx={{ borderRadius: 2, px: 3, mt: { xs: 1, md: 0 } }}
                        onClick={() => form.setOpen(true)}
                    >
                        จัดสอบใหม่
                    </Button>
                </Stack>
            </Paper>

            <Divider sx={{ mb: 3 }} />

            {/* Dialog */}
            <CreateSessionDialog {...form} />
            {exams.data.length >= 3 && (
                <Stack direction="row" justifyContent="center" sx={{ mb: 3 }}>
                    <Pagination
                        count={exams.last_page}
                        page={exams.current_page}
                        onChange={handlePageChange}
                        color="primary"
                        shape="rounded"
                        siblingCount={1}
                        boundaryCount={1}
                    />
                </Stack>
            )}

            <Box sx={{ position: "relative", minHeight: 200 }}>
                {/* ถ้าไม่มีรอบสอบ → แสดงข้อความตรงกลาง */}
                {exams.data.length === 0 && !loading && (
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
                        <Typography>ไม่มีรอบสอบ</Typography>
                    </Box>
                )}

                {/* รายการรอบสอบ */}
                {exams.data.length > 0 && (
                    <Stack spacing={2} sx={{ opacity: loading ? 0.3 : 1, transition: "0.2s" }}>
                        {exams.data.map((s) => (
                            <SessionCard key={s.id} s={s} copy={form.copy} />
                        ))}
                    </Stack>
                )}

                {/* Loading overlay */}
                {loading && (
                    <Box
                        sx={{
                            position: "absolute",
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
            </Box>



            {/* --- Pagination --- */}
            <Stack direction="row" justifyContent="center" sx={{ mt: 3 }}>
                <Pagination
                    count={exams.last_page}
                    page={exams.current_page}
                    onChange={handlePageChange}
                    color="primary"
                    shape="rounded"
                    siblingCount={1}
                    boundaryCount={1}
                />
            </Stack>


        </Box>
    );
}
