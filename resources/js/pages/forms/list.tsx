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
} from '@mui/material';
import {
    Delete as DeleteIcon,
    Edit as EditIcon,
    Warning as WarningIcon,
    Close as CloseIcon,
    MoreVert as MoreVertIcon,
} from '@mui/icons-material';

import AuthLayout from "@/layouts/AuthLayout";
import { Link, router } from "@inertiajs/react";
import { useState, forwardRef } from "react";
import FormCard from "@/components/forms/list/FormCard";
import FormSearch from "@/components/forms/list/FormSearch";
import useFormList from "@/hooks/useFormList";
import { destroy } from "@/actions/App/Http/Controllers/FormController";

const SlideTransition = forwardRef(function Transition(props, ref) {
    return <Slide direction="up" ref={ref} {...props} />;
});

export default function FormListPage({ forms }) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const {
        search,
        setSearch,
        loading,
        handlePageChange,
    } = useFormList(forms);

    const [menuAnchor, setMenuAnchor] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [selectedTitle, setSelectedTitle] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const openMenu = (event, id, title = '') => {
        setMenuAnchor(event.currentTarget);
        setSelectedId(id);
        setSelectedTitle(title);
    };

    const closeMenu = () => {
        setMenuAnchor(null);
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
        setDeleting(true);
        router.delete(destroy(selectedId).url, {
            onFinish: () => {
                setDeleting(false);
                setConfirmOpen(false);
                setSelectedId(null);
                setSelectedTitle('');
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
                                fontSize: { xs: '1.25rem', md: '1.5rem' },
                                color: 'text.primary',
                            }}
                        >
                            รายการแบบทดสอบทั้งหมด
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mt: 0.5,
                                fontSize: { xs: '0.875rem', md: '1rem' },
                            }}
                        >
                            จัดการแบบทดสอบที่คุณสร้างไว้ทั้งหมดในระบบ
                        </Typography>
                    </Box>

                    <Link href="/forms/create" style={{ textDecoration: 'none' }}>
                        <Button
                            variant="contained"
                            fullWidth={isMobile}
                            sx={{
                                borderRadius: 2,
                                px: { xs: 2, md: 3 },
                                py: { xs: 1.25, md: 1 },
                                fontWeight: 600,
                                boxShadow: `0 4px 14px ${alpha(theme.palette.primary.main, 0.35)}`,
                                '&:hover': {
                                    boxShadow: `0 6px 20px ${alpha(theme.palette.primary.main, 0.45)}`,
                                    transform: 'translateY(-1px)',
                                },
                                transition: 'all 0.2s ease-in-out',
                            }}
                        >
                            + เพิ่มแบบทดสอบใหม่
                        </Button>
                    </Link>
                </Stack>
            </Paper>

            {/* Search Box */}
            <FormSearch search={search} setSearch={setSearch} />

            {/* Content Grid */}
            <Box sx={{ position: 'relative', minHeight: 200 }}>
                {/* Loading Overlay */}
                <Fade in={loading}>
                    <Box
                        sx={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            bgcolor: alpha(theme.palette.background.default, 0.8),
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            zIndex: 10,
                            borderRadius: 2,
                            backdropFilter: 'blur(4px)',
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
                    {/* Empty State */}
                    {forms.data.length === 0 && !loading && (
                        <Grid size={{ xs: 12 }}>
                            <Paper
                                elevation={0}
                                sx={{
                                    py: 8,
                                    px: 3,
                                    textAlign: 'center',
                                    borderRadius: 3,
                                    bgcolor: alpha(theme.palette.grey[500], 0.04),
                                    border: `2px dashed ${alpha(theme.palette.grey[500], 0.2)}`,
                                }}
                            >
                                <Typography
                                    variant="h6"
                                    color="text.secondary"
                                    sx={{ mb: 1 }}
                                >
                                    ไม่มีแบบทดสอบ
                                </Typography>
                                <Typography
                                    variant="body2"
                                    color="text.disabled"
                                    sx={{ mb: 3 }}
                                >
                                    เริ่มต้นสร้างแบบทดสอบแรกของคุณ
                                </Typography>
                                <Link href="/forms/create" style={{ textDecoration: 'none' }}>
                                    <Button variant="outlined" sx={{ borderRadius: 2 }}>
                                        + สร้างแบบทดสอบ
                                    </Button>
                                </Link>
                            </Paper>
                        </Grid>
                    )}

                    {/* Form Cards */}
                    {forms.data.map((f, index) => (
                        <Grid
                            size={{ xs: 12, sm: 6, md: 4 }}
                            key={f.id}
                            sx={{
                                animation: 'fadeInUp 0.4s ease-out forwards',
                                animationDelay: `${index * 0.05}s`,
                                opacity: 0,
                                '@keyframes fadeInUp': {
                                    from: {
                                        opacity: 0,
                                        transform: 'translateY(20px)',
                                    },
                                    to: {
                                        opacity: 1,
                                        transform: 'translateY(0)',
                                    },
                                },
                            }}
                        >
                            <FormCard f={f} openMenu={(e) => openMenu(e, f.id, f.title)} />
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
                        '& .MuiPagination-ul': {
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
                            '& .MuiPaginationItem-root': {
                                fontWeight: 500,
                            },
                        }}
                    />
                </Stack>
            )}

            {/* Context Menu - ปรับปรุงให้สวยขึ้น */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={closeMenu}
                TransitionComponent={Fade}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                slotProps={{
                    paper: {
                        elevation: 3,
                        sx: {
                            minWidth: 180,
                            borderRadius: 2,
                            mt: 1,
                            overflow: 'visible',
                            '&::before': {
                                content: '""',
                                display: 'block',
                                position: 'absolute',
                                top: 0,
                                right: 14,
                                width: 10,
                                height: 10,
                                bgcolor: 'background.paper',
                                transform: 'translateY(-50%) rotate(45deg)',
                                zIndex: 0,
                                boxShadow: '-2px -2px 4px rgba(0,0,0,0.05)',
                            },
                        },
                    },
                }}
            >
                <Link
                    href={`/forms/${selectedId}/edit`}
                    style={{ textDecoration: "none", color: 'inherit' }}
                >
                    <MenuItem
                        sx={{
                            py: 1.5,
                            px: 2,
                            gap: 1.5,
                            '&:hover': {
                                bgcolor: alpha(theme.palette.primary.main, 0.08),
                            },
                        }}
                    >
                        <ListItemIcon sx={{ minWidth: 'auto' }}>
                            <EditIcon fontSize="small" color="primary" />
                        </ListItemIcon>
                        <ListItemText
                            primary="แก้ไข"
                            primaryTypographyProps={{
                                variant: 'body2',
                                fontWeight: 500,
                            }}
                        />
                    </MenuItem>
                </Link>

                <Divider sx={{ my: 0.5 }} />

                <MenuItem
                    onClick={handleDeleteClick}
                    sx={{
                        py: 1.5,
                        px: 2,
                        gap: 1.5,
                        color: 'error.main',
                        '&:hover': {
                            bgcolor: alpha(theme.palette.error.main, 0.08),
                        },
                    }}
                >
                    <ListItemIcon sx={{ minWidth: 'auto' }}>
                        <DeleteIcon fontSize="small" color="error" />
                    </ListItemIcon>
                    <ListItemText
                        primary="ลบ"
                        primaryTypographyProps={{
                            variant: 'body2',
                            fontWeight: 500,
                        }}
                    />
                </MenuItem>
            </Menu>

            {/* Delete Confirmation Dialog - ปรับปรุงใหม่ */}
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
                        position: { xs: 'fixed', sm: 'relative' },
                        bottom: { xs: 0, sm: 'auto' },
                        maxHeight: { xs: '70vh', sm: 'calc(100% - 64px)' },
                        width: { xs: '100%', sm: 'auto' },
                        borderBottomLeftRadius: { xs: 0, sm: 24 },
                        borderBottomRightRadius: { xs: 0, sm: 24 },
                    },
                }}
            >
                {/* Close Button */}
                <IconButton
                    aria-label="close"
                    onClick={handleCloseDialog}
                    disabled={deleting}
                    sx={{
                        position: 'absolute',
                        right: 8,
                        top: 8,
                        color: 'text.secondary',
                        zIndex: 1,
                    }}
                >
                    <CloseIcon />
                </IconButton>

                {/* Warning Icon */}
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'center',
                        pt: 4,
                        pb: 1,
                    }}
                >
                    <Box
                        sx={{
                            width: 72,
                            height: 72,
                            borderRadius: '50%',
                            bgcolor: alpha(theme.palette.error.main, 0.1),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            animation: 'pulse 2s ease-in-out infinite',
                            '@keyframes pulse': {
                                '0%, 100%': {
                                    transform: 'scale(1)',
                                    boxShadow: `0 0 0 0 ${alpha(theme.palette.error.main, 0.4)}`,
                                },
                                '50%': {
                                    transform: 'scale(1.05)',
                                    boxShadow: `0 0 0 10px ${alpha(theme.palette.error.main, 0)}`,
                                },
                            },
                        }}
                    >
                        <WarningIcon
                            sx={{
                                fontSize: 36,
                                color: 'error.main',
                            }}
                        />
                    </Box>
                </Box>

                <DialogTitle
                    sx={{
                        textAlign: 'center',
                        pt: 2,
                        pb: 1,
                        fontWeight: 700,
                        fontSize: { xs: '1.125rem', sm: '1.25rem' },
                    }}
                >
                    ยืนยันการลบแบบทดสอบ
                </DialogTitle>

                <DialogContent sx={{ textAlign: 'center', px: 3 }}>
                    <Typography
                        color="text.secondary"
                        variant="body2"
                        sx={{ mb: 2 }}
                    >
                        คุณกำลังจะลบแบบทดสอบนี้
                    </Typography>

                    {selectedTitle && (
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                bgcolor: alpha(theme.palette.grey[500], 0.08),
                                borderRadius: 2,
                                mb: 2,
                            }}
                        >
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                sx={{
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                "{selectedTitle}"
                            </Typography>
                        </Paper>
                    )}

                    <Typography
                        variant="caption"
                        color="error"
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 0.5,
                        }}
                    >
                        <WarningIcon sx={{ fontSize: 14 }} />
                        การดำเนินการนี้ไม่สามารถย้อนกลับได้
                    </Typography>
                </DialogContent>

                <DialogActions
                    sx={{
                        px: 3,
                        pb: { xs: 4, sm: 3 },
                        pt: 2,
                        flexDirection: { xs: 'column', sm: 'row' },
                        gap: 1.5,
                        '& > button': {
                            m: 0,
                        },
                    }}
                >
                    <Button
                        onClick={handleCloseDialog}
                        disabled={deleting}
                        variant="outlined"
                        fullWidth={isMobile}
                        sx={{
                            borderRadius: 2,
                            py: 1.25,
                            px: 3,
                            fontWeight: 600,
                            order: { xs: 2, sm: 1 },
                            borderColor: 'divider',
                            color: 'text.secondary',
                            '&:hover': {
                                borderColor: 'text.secondary',
                                bgcolor: alpha(theme.palette.grey[500], 0.08),
                            },
                        }}
                    >
                        ยกเลิก
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={confirmDelete}
                        disabled={deleting}
                        fullWidth={isMobile}
                        startIcon={deleting ? <CircularProgress size={18} color="inherit" /> : <DeleteIcon />}
                        sx={{
                            borderRadius: 2,
                            py: 1.25,
                            px: 3,
                            fontWeight: 600,
                            order: { xs: 1, sm: 2 },
                            boxShadow: deleting ? 'none' : `0 4px 14px ${alpha(theme.palette.error.main, 0.35)}`,
                            '&:hover': {
                                boxShadow: `0 6px 20px ${alpha(theme.palette.error.main, 0.45)}`,
                            },
                        }}
                    >
                        {deleting ? 'กำลังลบ...' : 'ลบแบบทดสอบ'}
                    </Button>
                </DialogActions>
            </Dialog>
        </AuthLayout>
    );
}
