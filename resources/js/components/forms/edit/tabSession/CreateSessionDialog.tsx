import {
    Dialog, DialogActions, DialogContent, DialogTitle,
    Button, TextField, Alert, Box
} from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { LoadingButton } from "@mui/lab";

export default function CreateSessionDialog({
    open, setOpen,
    sessionName, setSessionName,
    startTime, setStartTime,
    endTime, setEndTime,
    errors = {},
    processing = false,
    createSession
}) {
    return (
        <Dialog open={open} onClose={() => !processing && setOpen(false)} maxWidth="sm" fullWidth>
            <DialogTitle>สร้างรอบสอบใหม่</DialogTitle>

            <DialogContent dividers>
                {errors.general && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {errors.general}
                    </Alert>
                )}

                <TextField
                    fullWidth
                    label="ชื่อรอบสอบ"
                    value={sessionName}
                    onChange={(e) => setSessionName(e.target.value)}
                    error={!!errors.title}
                    helperText={errors.title}
                    sx={{ mb: 3 }}
                    disabled={processing}
                />

                <Box sx={{ mb: 3 }}>
                    <DateTimePicker
                        label="เวลาเริ่มสอบ"
                        value={startTime}
                        onChange={(v) => setStartTime(v)}
                        ampm={false}
                        disabled={processing}
                        slotProps={{
                            textField: {
                                fullWidth: true,
                                error: !!errors.start_date,
                                helperText: errors.start_date,
                            },
                        }}
                    />
                </Box>

                <DateTimePicker
                    label="เวลาสิ้นสุดสอบ"
                    value={endTime}
                    onChange={(v) => setEndTime(v)}
                    ampm={false}
                    disabled={processing}
                    slotProps={{
                        textField: {
                            fullWidth: true,
                            error: !!errors.end_date,
                            helperText: errors.end_date,
                        },
                    }}
                />
            </DialogContent>

            <DialogActions>
                <Button onClick={() => setOpen(false)} disabled={processing}>
                    ยกเลิก
                </Button>
                <LoadingButton
                    variant="contained"
                    onClick={createSession}
                    loading={processing}
                >
                    สร้างรอบสอบ
                </LoadingButton>
            </DialogActions>
        </Dialog>
    );
}
