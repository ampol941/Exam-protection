import { AudienceFixButtons, audienceProblem, audienceSummary, type Audience } from '@/components/exams/ExamAudience';
import { Link } from '@inertiajs/react';
import CloseIcon from '@mui/icons-material/Close';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import MonitorIcon from '@mui/icons-material/Monitor';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    InputAdornment,
    Slide,
    Snackbar,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import { QRCodeSVG } from 'qrcode.react';
import { forwardRef, useState } from 'react';

const SlideTransition = forwardRef(function Transition(props: any, ref: any) {
    return <Slide direction="up" ref={ref} {...props} />;
});

// audience (ถ้าส่งมา): ข้อสอบที่ยังไม่มีนักเรียนเข้าสอบได้ จะไม่แสดงลิงก์และ QR แต่บอกให้เลือกชั้นเรียนหรือเพิ่มเข้ารายวิชาก่อน
export default function ShareLinkDialog({
    open,
    onClose,
    link,
    title,
    monitorUrl,
    audience,
    formId,
}: {
    open: boolean;
    onClose: () => void;
    link: string;
    title: string;
    monitorUrl?: string;
    audience?: Audience;
    formId?: string;
}) {
    const locked = !!audience && !audience.reachable;
    const [copied, setCopied] = useState(false);

    const fallbackCopy = (text: string) => {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.top = '-1000px';
        textarea.style.left = '-1000px';
        document.body.appendChild(textarea);
        textarea.select();
        textarea.setSelectionRange(0, 99999);
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(true);
    };

    const handleCopy = async () => {
        if (!link) return;
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(link);
                setCopied(true);
            } else {
                fallbackCopy(link);
            }
        } catch {
            fallbackCopy(link);
        }
    };

    return (
        <>
            <Dialog
                open={open}
                onClose={onClose}
                fullWidth
                maxWidth="sm"
                TransitionComponent={SlideTransition}
                PaperProps={{
                    sx: {
                        borderRadius: { xs: 0, sm: 3 },
                        m: { xs: 0, sm: 2 },
                        position: { xs: 'fixed', sm: 'relative' },
                        bottom: { xs: 0, sm: 'auto' },
                        maxHeight: { xs: '85vh', sm: 'calc(100% - 64px)' },
                        width: { xs: '100%', sm: '100%' },
                    },
                }}
            >
                <DialogTitle sx={{ m: 0, p: 2.5, fontWeight: 700 }}>
                    แชร์ลิงก์สำหรับผู้เข้าสอบ
                    <IconButton
                        onClick={onClose}
                        sx={{
                            position: 'absolute',
                            right: 12,
                            top: 12,
                            color: 'grey.500',
                        }}
                    >
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers>
                    <Stack spacing={2.5} alignItems="center" sx={{ py: 1 }}>
                        <Typography variant="h6" sx={{ fontWeight: 600, textAlign: 'center', color: 'primary.main' }}>
                            {title}
                        </Typography>

                        {locked && audience && (
                            <Alert severity="warning" sx={{ width: '100%', borderRadius: 2 }}>
                                <Typography fontWeight={700} sx={{ mb: 0.5 }}>
                                    เลือกชั้นเรียนหรือเพิ่มเข้ารายวิชาก่อนแชร์ลิงก์
                                </Typography>
                                {audienceProblem(audience)} ถ้าแชร์ตอนนี้ นักเรียนที่เปิดลิงก์จะเข้าสอบไม่ได้
                                {formId && <AudienceFixButtons audience={audience} formId={formId} />}
                            </Alert>
                        )}

                        {!locked && audience && (
                            <Alert severity="info" variant="outlined" sx={{ width: '100%', borderRadius: 2 }}>
                                ผู้ที่เข้าสอบได้: <b>{audienceSummary(audience)}</b>
                            </Alert>
                        )}

                        {!locked && (
                            <>
                                <Box
                                    sx={{
                                        p: 2.5,
                                        bgcolor: '#fff',
                                        borderRadius: 3,
                                        border: '1px solid #e0e0e0',
                                        boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
                                        display: 'flex',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                    }}
                                >
                                    {link && <QRCodeSVG value={link} size={220} level="H" includeMargin={false} />}
                                </Box>

                                <Typography variant="body2" color="text.secondary" textAlign="center">
                                    ให้ผู้เข้าสอบสแกน QR Code หรือส่งลิงก์ด้านล่างเพื่อเข้าทำข้อสอบในระบบทันที
                                </Typography>

                                <TextField
                                    fullWidth
                                    size="small"
                                    value={link || ''}
                                    InputProps={{
                                        readOnly: true,
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                <IconButton onClick={handleCopy} edge="end" color="primary">
                                                    <ContentCopyIcon />
                                                </IconButton>
                                            </InputAdornment>
                                        ),
                                        sx: {
                                            borderRadius: 2,
                                            bgcolor: '#f5f5f5',
                                            fontSize: '0.9rem',
                                        },
                                    }}
                                />

                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ width: '100%' }}>
                                    <Button
                                        fullWidth
                                        variant="contained"
                                        startIcon={<ContentCopyIcon />}
                                        onClick={handleCopy}
                                        sx={{ borderRadius: 2, py: 1.1, fontWeight: 600 }}
                                    >
                                        คัดลอกลิงก์สอบ
                                    </Button>

                                    {link && (
                                        <Button
                                            fullWidth
                                            variant="outlined"
                                            startIcon={<OpenInNewIcon />}
                                            component="a"
                                            href={link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            sx={{ borderRadius: 2, py: 1.1, fontWeight: 600 }}
                                        >
                                            เปิดหน้าเข้าสอบ
                                        </Button>
                                    )}
                                </Stack>
                            </>
                        )}
                    </Stack>
                </DialogContent>

                <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
                    <Button onClick={onClose} color="inherit" sx={{ borderRadius: 2 }}>
                        ปิดหน้าต่าง
                    </Button>

                    {monitorUrl && (
                        <Button
                            component={Link}
                            href={monitorUrl}
                            variant="contained"
                            color="warning"
                            startIcon={<MonitorIcon />}
                            sx={{ borderRadius: 2, fontWeight: 600 }}
                        >
                            ไปที่หน้าคุมสอบ (Monitor)
                        </Button>
                    )}
                </DialogActions>
            </Dialog>

            <Snackbar
                open={copied}
                autoHideDuration={2500}
                onClose={() => setCopied(false)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert severity="success" variant="filled" onClose={() => setCopied(false)}>
                    คัดลอกลิงก์เข้าสอบเรียบร้อยแล้ว!
                </Alert>
            </Snackbar>
        </>
    );
}
