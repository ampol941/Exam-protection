import {
    Dialog,
    DialogTitle,
    DialogContent,
    Stack,
    Typography,
    TextField,
    IconButton,
    InputAdornment,
    Box,
    Snackbar,
    Alert,
    Slide,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { QRCodeSVG } from "qrcode.react";
import { useState, forwardRef } from "react";
const SlideTransition = forwardRef(function Transition(props, ref) {
    return <Slide direction="up" ref={ref} {...props} />;
});

export default function ShareLinkDialog({ open, onClose, link, title }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
        } catch (err) {
            console.error("Failed to copy:", err);
        }
    };

    return (
        <>
            <Dialog
                open={open}
                onClose={onClose}
                fullWidth
                maxWidth="md"
                TransitionComponent={SlideTransition}
                PaperProps={{
                    sx: {
                        borderRadius: { xs: 0, sm: 3 },
                        m: { xs: 0, sm: 2 },
                        position: { xs: 'fixed', sm: 'relative' },
                        bottom: { xs: 0, sm: 'auto' },
                        maxHeight: { xs: '80vh', sm: 'calc(100% - 64px)' },
                        width: { xs: '100%', sm: '100%' },  // auto → 100%
                    },
                }}
            >
                <DialogTitle sx={{ m: 0, p: 2, fontWeight: 600 }}>
                    แชร์ลิงก์เข้าสอบ
                    <IconButton
                        onClick={onClose}
                        sx={{
                            position: "absolute",
                            right: 8,
                            top: 8,
                            color: "grey.500",
                        }}
                    >
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers>
                    <Stack spacing={3} alignItems="center" sx={{ py: 2 }}>

                        <Typography
                            variant="subtitle1"
                            sx={{ fontWeight: 500, textAlign: "center" }}
                        >
                            {title}
                        </Typography>


                        <Box
                            sx={{
                                p: 2,
                                bgcolor: "#fff",
                                borderRadius: 2,
                                border: "1px solid #e0e0e0",
                                display: "flex",
                                justifyContent: "center",
                                alignItems: "center",
                            }}
                        >
                            <QRCodeSVG
                                value={link}
                                size={240}
                                level="H"
                                includeMargin={false}
                            />
                        </Box>

                        <Typography
                            variant="body2"
                            color="text.secondary"
                            textAlign="center"
                        >
                            สแกน QR Code หรือคัดลอกลิงก์ด้านล่าง
                        </Typography>


                        <TextField
                            fullWidth
                            size="small"
                            value={link}
                            InputProps={{
                                readOnly: true,
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton
                                            onClick={handleCopy}
                                            edge="end"
                                            color="primary"
                                        >
                                            <ContentCopyIcon />
                                        </IconButton>
                                    </InputAdornment>
                                ),
                                sx: {
                                    borderRadius: 2,
                                    bgcolor: "#f5f5f5",
                                    fontSize: "0.85rem",
                                },
                            }}
                        />
                    </Stack>
                </DialogContent>
            </Dialog >

            < Snackbar
                open={copied}
                autoHideDuration={2000}
                onClose={() => setCopied(false)
                }
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert
                    severity="success"
                    variant="filled"
                    onClose={() => setCopied(false)}
                >
                    คัดลอกลิงก์แล้ว!
                </Alert>
            </Snackbar >
        </>
    );
}