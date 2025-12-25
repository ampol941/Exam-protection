import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Typography
} from "@mui/material";

export default function ConfirmDialog({
    open,
    onClose,
    onConfirm,
    title = "ยืนยันการทำรายการ",
    description = "คุณแน่ใจหรือไม่?",
    confirmText = "ยืนยัน",
    cancelText = "ยกเลิก",
    danger = false,
}) {
    return (
        <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle>{title}</DialogTitle>

            <DialogContent>
                <Typography color="text.secondary">
                    {description}
                </Typography>
            </DialogContent>

            <DialogActions>
                <Button onClick={onClose}>
                    {cancelText}
                </Button>

                <Button
                    onClick={onConfirm}
                    color={danger ? "error" : "primary"}
                    variant="contained"
                >
                    {confirmText}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
