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
    IconButton,
    ListItemIcon,
    ListItemText,
    Fade,
    Slide,
    useMediaQuery,
    useTheme,
    Divider,
    alpha,
} from "@mui/material";
import {
    Delete as DeleteIcon,
    Edit as EditIcon,
    Share as ShareIcon,
    Monitor as MonitorIcon,
    Warning as WarningIcon,
    Close as CloseIcon,
} from "@mui/icons-material";

import AuthLayout from "@/layouts/AuthLayout";
import { Link, router } from "@inertiajs/react";
import { useState, forwardRef } from "react";
import FormCard from "@/components/forms/list/FormCard";
import FormSearch from "@/components/forms/list/FormSearch";
import ShareLinkDialog from "@/components/forms/edit/tabSession/ShareLinkDialog";
import useFormList from "@/hooks/useFormList";
import { destroy } from "@/actions/App/Http/Controllers/FormController";
import FeedbackPrompt from "@/components/FeedbackPrompt";

const SlideTransition = forwardRef(function Transition(props: any, ref: any) {
    return <Slide direction="up" ref={ref} {...props} />;
});

export default function FormListPage({ forms }: any) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    const { search, setSearch, loading, handlePageChange } = useFormList(forms);

    const [menuAnchor, setMenuAnchor] = useState<any>(null);
    const [selectedForm, setSelectedForm] = useState<any>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [shareTarget, setShareTarget] = useState<{
        open: boolean;
        title: string;
        link: string;
        monitorUrl: string;
        audience?: any;
        formId?: string;
    }>({
        open: false,
        title: "",
        link: "",
        monitorUrl: "",
    });

    const openMenu = (event: any, id: string, title = "") => {
        const found = forms.data.find((item: any) => item.id === id) || { id, title };
        setMenuAnchor(event.currentTarget);
        setSelectedForm(found);
    };

    const closeMenu = () => {
        setMenuAnchor(null);
    };

    const handleShareForm = async (formItem: any) => {
        closeMenu();

        if (formItem?.exam_id) {
            setShareTarget({
                open: true,
                title: formItem.title,
                link: `${window.location.origin}/exams/${formItem.exam_id}/join`,
                monitorUrl: `/exams/${formItem.exam_id}/monitor`,
                audience: formItem.audience,
                formId: formItem.id,
            });
            return;
        }

        try {
            const res = await fetch(`/forms/${formItem.id}/share`, {
                method: "GET",
                headers: {
                    Accept: "application/json",
                    "X-Requested-With": "XMLHttpRequest",
                },
                credentials: "same-origin",
            });
            const data = await res.json();
            if (data?.exam_id) {
                setShareTarget({
                    open: true,
                    title: formItem.title,
                    link: `${window.location.origin}/exams/${data.exam_id}/join`,
                    monitorUrl: `/exams/${data.exam_id}/monitor`,
                });
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleDeleteClick = () => {
        setConfirmOpen(true);
        closeMenu();
    };

    const handleCloseDialog = () => {
        if (!deleting) {
            setConfirmOpen(false);
        }
    };

    const confirmDelete = () => {
        if (!selectedForm?.id) return;
        setDeleting(true);
        router.delete(destroy(selectedForm.id).url, {
            onFinish: () => {
                setDeleting(false);
                setConfirmOpen(false);
                setSelectedForm(null);
            },
        });
    };

    return (
        <AuthLayout>
            {/* Header Section */}
            <Paper
                elevation={0}
                sx={{
                    p: { xs: 2, md: 3 },
                    mb: 3,
                    borderRadius: 3,
                    background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.08)} 0%, ${alpha(theme.palette.primary.light, 0.04)} 100%)`,
                    border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`,
                    borderTop: `4px solid ${theme.palette.primary.main}`,
                }}
            >
                <Stack
                    direction={{ xs: "column", md: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "stretch", md: "center" }}
                    spacing={2}
                >
                    <Box>
                        <Typography
                            variant="h5"
                            sx={{
                                fontWeight: 700,
                                fontSize: { xs: "1.25rem", md: "1.5rem" },
                                color: "text.primary",
                            }}
                        >
                            รายการแบบทดสอบทั้งหมด
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mt: 0.5,
                                fontSize: { xs: "0.875rem", md: "1rem" },
                            }}
                        >
                            กดปุ่ม "แชร์ลิงก์สอบ" เพื่อรับลิงก์และ QR Code ส่งให้ผู้เข้าสอบได้ทันที
                        </Typography>
                    </Box>

                    <Link href="/forms/create" style={{ textDecoration: "none" }}>
                        <Button
                            variant="contained"
                            fullWidth={isMobile}
                            sx={{
                                borderRadius: 2,
                                px: { xs: 2, md: 3 },
                                py: { xs: 1.25, md: 1 },
                                fontWeight: 600,
                                boxShadow: `0 4px 14px ${alpha(theme.palette.primary.main, 0.35)}`,
                                "&:hover": {
                                    boxShadow: `0 6px 20px ${alpha(theme.palette.primary.main, 0.45)}`,
                                    transform: "translateY(-1px)",
                                },
                                transition: "all 0.2s ease-in-out",
                            }}
                        >
                            + เพิ่มแบบทดสอบใหม่
                        </Button>
                    </Link>
                </Stack>
            </Paper>

            <FeedbackPrompt />

            {/* Search Box */}
            <FormSearch search={search} setSearch={setSearch} />

            {/* Content Grid */}
            <Box sx={{ position: "relative", minHeight: 200 }}>
                <Fade in={loading}>
                    <Box
                        sx={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            bgcolor: alpha(theme.palette.background.default, 0.8),
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                            zIndex: 10,
                            borderRadius: 2,
                            backdropFilter: "blur(4px)",
                        }}
                    >
                        <Stack alignItems="center" spacing={2}>
                            <CircularProgress size={40} thickness={4} />
                            <Typography variant="body2" color="text.secondary">
                                กำลังโหลด...
                            </Typography>
                        </Stack>
                    </Box>
                </Fade>

                <Grid container spacing={{ xs: 2, md: 3 }}>
                    {forms.data.length === 0 && !loading && (
                        <Grid size={{ xs: 12 }}>
                            <Paper
                                elevation={0}
                                sx={{
                                    py: 8,
                                    px: 3,
                                    textAlign: "center",
                                    borderRadius: 3,
                                    bgcolor: alpha(theme.palette.grey[500], 0.04),
                                    border: `2px dashed ${alpha(theme.palette.grey[500], 0.2)}`,
                                }}
                            >
                                <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
                                    ไม่มีแบบทดสอบ
                                </Typography>
                                <Typography variant="body2" color="text.disabled" sx={{ mb: 3 }}>
                                    เริ่มต้นสร้างแบบทดสอบแรกของคุณ
                                </Typography>
                                <Link href="/forms/create" style={{ textDecoration: "none" }}>
                                    <Button variant="outlined" sx={{ borderRadius: 2 }}>
                                        + สร้างแบบทดสอบ
                                    </Button>
                                </Link>
                            </Paper>
                        </Grid>
                    )}

                    {forms.data.map((f: any, index: number) => (
                        <Grid
                            size={{ xs: 12, sm: 6, md: 4 }}
                            key={f.id}
                            sx={{
                                animation: "fadeInUp 0.4s ease-out forwards",
                                animationDelay: `${index * 0.05}s`,
                                opacity: 0,
                                "@keyframes fadeInUp": {
                                    from: {
                                        opacity: 0,
                                        transform: "translateY(20px)",
                                    },
                                    to: {
                                        opacity: 1,
                                        transform: "translateY(0)",
                                    },
                                },
                            }}
                        >
                            <FormCard
                                f={f}
                                openMenu={(e: any) => openMenu(e, f.id, f.title)}
                                onShare={handleShareForm}
                            />
                        </Grid>
                    ))}
                </Grid>
            </Box>

            {/* Pagination */}
            {forms.last_page > 1 && (
                <Stack
                    direction="row"
                    justifyContent="center"
                    sx={{
                        my: 4,
                        "& .MuiPagination-ul": {
                            gap: { xs: 0.5, md: 1 },
                        },
                    }}
                >
                    <Pagination
                        count={forms.last_page}
                        page={forms.current_page}
                        onChange={handlePageChange}
                        color="primary"
                        shape="rounded"
                        size={isMobile ? "small" : "medium"}
                        siblingCount={isMobile ? 0 : 1}
                        boundaryCount={1}
                        sx={{
                            "& .MuiPaginationItem-root": {
                                fontWeight: 500,
                            },
                        }}
                    />
                </Stack>
            )}

            {/* Context Menu */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={closeMenu}
                TransitionComponent={Fade}
                transformOrigin={{ horizontal: "right", vertical: "top" }}
                anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
                slotProps={{
                    paper: {
                        elevation: 3,
                        sx: {
                            minWidth: 200,
                            borderRadius: 2,
                            mt: 1,
                        },
                    },
                }}
            >
                <MenuItem
                    onClick={() => selectedForm && handleShareForm(selectedForm)}
                    sx={{ py: 1.25, px: 2, gap: 1.5 }}
                >
                    <ListItemIcon sx={{ minWidth: "auto" }}>
                        <ShareIcon fontSize="small" color="primary" />
                    </ListItemIcon>
                    <ListItemText
                        primary="แชร์ลิงก์สอบ"
                        primaryTypographyProps={{ variant: "body2", fontWeight: 500 }}
                    />
                </MenuItem>

                {selectedForm?.exam_id && (
                    <Link
                        href={`/exams/${selectedForm.exam_id}/monitor`}
                        style={{ textDecoration: "none", color: "inherit" }}
                    >
                        <MenuItem sx={{ py: 1.25, px: 2, gap: 1.5 }}>
                            <ListItemIcon sx={{ minWidth: "auto" }}>
                                <MonitorIcon fontSize="small" color="warning" />
                            </ListItemIcon>
                            <ListItemText
                                primary="หน้าคุมสอบ"
                                primaryTypographyProps={{ variant: "body2", fontWeight: 500 }}
                            />
                        </MenuItem>
                    </Link>
                )}

                <Link
                    href={`/forms/${selectedForm?.id}/edit`}
                    style={{ textDecoration: "none", color: "inherit" }}
                >
                    <MenuItem sx={{ py: 1.25, px: 2, gap: 1.5 }}>
                        <ListItemIcon sx={{ minWidth: "auto" }}>
                            <EditIcon fontSize="small" color="info" />
                        </ListItemIcon>
                        <ListItemText
                            primary="แก้ไขข้อสอบ"
                            primaryTypographyProps={{ variant: "body2", fontWeight: 500 }}
                        />
                    </MenuItem>
                </Link>

                <Divider sx={{ my: 0.5 }} />

                <MenuItem
                    onClick={handleDeleteClick}
                    sx={{ py: 1.25, px: 2, gap: 1.5, color: "error.main" }}
                >
                    <ListItemIcon sx={{ minWidth: "auto" }}>
                        <DeleteIcon fontSize="small" color="error" />
                    </ListItemIcon>
                    <ListItemText
                        primary="ลบ"
                        primaryTypographyProps={{ variant: "body2", fontWeight: 500 }}
                    />
                </MenuItem>
            </Menu>

            {/* Share Link Dialog */}
            <ShareLinkDialog
                open={shareTarget.open}
                onClose={() => setShareTarget((prev) => ({ ...prev, open: false }))}
                link={shareTarget.link}
                title={shareTarget.title}
                monitorUrl={shareTarget.monitorUrl}
                audience={shareTarget.audience}
                formId={shareTarget.formId}
            />

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={confirmOpen}
                onClose={handleCloseDialog}
                TransitionComponent={SlideTransition}
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: { xs: 0, sm: 3 },
                        m: { xs: 0, sm: 2 },
                    },
                }}
            >
                <IconButton
                    aria-label="close"
                    onClick={handleCloseDialog}
                    disabled={deleting}
                    sx={{
                        position: "absolute",
                        right: 8,
                        top: 8,
                        color: "text.secondary",
                        zIndex: 1,
                    }}
                >
                    <CloseIcon />
                </IconButton>

                <Box sx={{ display: "flex", justifyContent: "center", pt: 4, pb: 1 }}>
                    <Box
                        sx={{
                            width: 72,
                            height: 72,
                            borderRadius: "50%",
                            bgcolor: alpha(theme.palette.error.main, 0.1),
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <WarningIcon sx={{ fontSize: 36, color: "error.main" }} />
                    </Box>
                </Box>

                <DialogTitle sx={{ textAlign: "center", pt: 2, pb: 1, fontWeight: 700 }}>
                    ยืนยันการลบแบบทดสอบ
                </DialogTitle>

                <DialogContent sx={{ textAlign: "center", px: 3 }}>
                    <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
                        คุณกำลังจะลบแบบทดสอบนี้
                    </Typography>

                    {selectedForm?.title && (
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                bgcolor: alpha(theme.palette.grey[500], 0.08),
                                borderRadius: 2,
                                mb: 2,
                            }}
                        >
                            <Typography variant="body2" fontWeight={600} noWrap>
                                "{selectedForm.title}"
                            </Typography>
                        </Paper>
                    )}

                    <Typography
                        variant="caption"
                        color="error"
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 0.5,
                        }}
                    >
                        <WarningIcon sx={{ fontSize: 14 }} />
                        การดำเนินการนี้ไม่สามารถย้อนกลับได้
                    </Typography>
                </DialogContent>

                <DialogActions sx={{ px: 3, pb: 3, pt: 2, gap: 1.5 }}>
                    <Button
                        onClick={handleCloseDialog}
                        disabled={deleting}
                        variant="outlined"
                        fullWidth={isMobile}
                        sx={{ borderRadius: 2, py: 1.25 }}
                    >
                        ยกเลิก
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={confirmDelete}
                        disabled={deleting}
                        fullWidth={isMobile}
                        startIcon={
                            deleting ? (
                                <CircularProgress size={18} color="inherit" />
                            ) : (
                                <DeleteIcon />
                            )
                        }
                        sx={{ borderRadius: 2, py: 1.25, fontWeight: 600 }}
                    >
                        {deleting ? "กำลังลบ..." : "ลบแบบทดสอบ"}
                    </Button>
                </DialogActions>
            </Dialog>
        </AuthLayout>
    );
}
