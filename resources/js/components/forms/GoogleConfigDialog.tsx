import { useState } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Typography,
    Box,
    Paper,
    Stack,
    IconButton,
    InputAdornment,
    Alert,
    CircularProgress,
    Link,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import GoogleIcon from "@mui/icons-material/Google";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";

import { csrfHeaders } from '@/lib/csrf';
interface GoogleConfigDialogProps {
    open: boolean;
    onClose: () => void;
    redirectUri: string;
    onConfigSaved?: () => void;
}

export default function GoogleConfigDialog({
    open,
    onClose,
    redirectUri,
    onConfigSaved,
}: GoogleConfigDialogProps) {
    const [clientId, setClientId] = useState("");
    const [clientSecret, setClientSecret] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);

    const effectiveRedirectUri =
        redirectUri || (typeof window !== "undefined" ? `${window.location.origin}/google/callback` : "");

    const handleCopyRedirectUri = async () => {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(effectiveRedirectUri);
            } else {
                const textarea = document.createElement("textarea");
                textarea.value = effectiveRedirectUri;
                textarea.style.position = "fixed";
                textarea.style.top = "-1000px";
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand("copy");
                document.body.removeChild(textarea);
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            // ignore
        }
    };

    const handleSaveAndConnect = async () => {
        if (!clientId.trim() || !clientSecret.trim()) {
            setError("กรุณากรอกทั้ง Client ID และ Client Secret ให้ครบถ้วน");
            return;
        }

        setError("");
        setSaving(true);

        try {

            const response = await fetch("/google/config", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                    "X-Requested-With": "XMLHttpRequest",
                    ...csrfHeaders(),
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    client_id: clientId.trim(),
                    client_secret: clientSecret.trim(),
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || data.error || "บันทึกการตั้งค่าไม่สำเร็จ");
            }

            if (onConfigSaved) {
                onConfigSaved();
            }

            // พาผู้ใช้ไปยังหน้าลงชื่อเข้าใช้ Google ทันที
            const currentPath = window.location.pathname + window.location.search;
            window.location.href = `/google/auth?redirect_to=${encodeURIComponent(currentPath)}`;
        } catch (err: any) {
            setError(err.message || "เกิดข้อผิดพลาดในการบันทึก");
            setSaving(false);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={saving ? undefined : onClose}
            maxWidth="sm"
            fullWidth
            PaperProps={{
                sx: { borderRadius: 3, p: 1 },
            }}
        >
            <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", pb: 1 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <GoogleIcon sx={{ color: "#4285f4", fontSize: 28 }} />
                    <Typography variant="h6" fontWeight={700}>
                        ตั้งค่าเชื่อมต่อบัญชี Google
                    </Typography>
                </Box>
                <IconButton onClick={onClose} disabled={saving} size="small">
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            <DialogContent dividers sx={{ py: 2.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.6 }}>
                    การลงชื่อเข้าใช้ด้วย Google สำหรับดึงข้อสอบและเฉลยจาก Google Forms ส่วนตัว จำเป็นต้องใช้ <b>OAuth Client ID</b> จาก Google Cloud (สร้างฟรี ใช้งานได้ตลอด)
                </Typography>

                <Paper
                    variant="outlined"
                    sx={{
                        p: 2,
                        mb: 2.5,
                        bgcolor: "rgba(66, 133, 244, 0.04)",
                        borderColor: "rgba(66, 133, 244, 0.25)",
                        borderRadius: 2,
                    }}
                >
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1, color: "#1976d2" }}>
                        1. นำ URL ด้านล่างไปใส่ในช่อง "Authorized redirect URIs":
                    </Typography>

                    <TextField
                        fullWidth
                        size="small"
                        value={effectiveRedirectUri}
                        InputProps={{
                            readOnly: true,
                            endAdornment: (
                                <InputAdornment position="end">
                                    <Button
                                        size="small"
                                        variant="contained"
                                        startIcon={copied ? <CheckCircleIcon /> : <ContentCopyIcon />}
                                        color={copied ? "success" : "primary"}
                                        onClick={handleCopyRedirectUri}
                                        sx={{ borderRadius: 1.5, textTransform: "none", py: 0.5, px: 1.5 }}
                                    >
                                        {copied ? "คัดลอกแล้ว!" : "คัดลอก"}
                                    </Button>
                                </InputAdornment>
                            ),
                            sx: { bgcolor: "#fff", borderRadius: 1.5, fontSize: "0.85rem" },
                        }}
                    />

                    <Box sx={{ mt: 1.5, display: "flex", justifyContent: "flex-end" }}>
                        <Link
                            href="https://console.cloud.google.com/apis/credentials"
                            target="_blank"
                            rel="noopener noreferrer"
                            sx={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 0.5,
                                fontSize: "0.85rem",
                                fontWeight: 600,
                            }}
                        >
                            เปิดหน้า Google Cloud Console Credentials <OpenInNewIcon fontSize="inherit" />
                        </Link>
                    </Box>
                </Paper>

                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                    2. วางรหัส Client ID และ Client Secret:
                </Typography>

                <Stack spacing={2}>
                    <TextField
                        label="Google Client ID"
                        placeholder="เช่น 123456789-xxxx.apps.googleusercontent.com"
                        fullWidth
                        size="small"
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        disabled={saving}
                        required
                        InputProps={{ sx: { borderRadius: 2 } }}
                    />

                    <TextField
                        label="Google Client Secret"
                        placeholder="เช่น GOCSPX-xxxxxxxxxxxxxxxxxxxx"
                        type="password"
                        fullWidth
                        size="small"
                        value={clientSecret}
                        onChange={(e) => setClientSecret(e.target.value)}
                        disabled={saving}
                        required
                        InputProps={{ sx: { borderRadius: 2 } }}
                    />
                </Stack>

                {error && (
                    <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>
                        {error}
                    </Alert>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
                <Button onClick={onClose} disabled={saving} color="inherit" sx={{ borderRadius: 2 }}>
                    ยกเลิก
                </Button>
                <Button
                    variant="contained"
                    onClick={handleSaveAndConnect}
                    disabled={saving || !clientId.trim() || !clientSecret.trim()}
                    startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <GoogleIcon />}
                    sx={{
                        borderRadius: 2,
                        px: 3,
                        bgcolor: "#4285f4",
                        "&:hover": { bgcolor: "#3367d6" },
                        fontWeight: 600,
                    }}
                >
                    {saving ? "กำลังบันทึก..." : "บันทึกและเชื่อมต่อ Google ทันที"}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
