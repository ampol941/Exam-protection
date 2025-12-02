// components/sessions/CreateSessionDialog.jsx
import {
    Dialog, DialogActions, DialogContent, DialogTitle,
    Button, TextField
} from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

export default function CreateSessionDialog({
                                                open, setOpen,
                                                sessionName, setSessionName,
                                                startTime, setStartTime,
                                                endTime, setEndTime,
                                                createSession
                                            }) {
    return (
        <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
            <DialogTitle>สร้างรอบสอบใหม่</DialogTitle>

            <DialogContent dividers>
                <TextField
                    fullWidth
                    label="ชื่อรอบสอบ"
                    value={sessionName}
                    onChange={(e) => setSessionName(e.target.value)}
                    sx={{ mb: 3 }}
                />

                <DateTimePicker
                    label="เวลาเริ่มสอบ"
                    value={startTime}
                    onChange={(v) => setStartTime(v)}
                    sx={{ mb: 3, width: "100%" }}
                />

                <DateTimePicker
                    label="เวลาสิ้นสุดสอบ"
                    value={endTime}
                    onChange={(v) => setEndTime(v)}
                    sx={{ width: "100%" }}
                />
            </DialogContent>

            <DialogActions>
                <Button onClick={() => setOpen(false)}>ยกเลิก</Button>
                <Button variant="contained" onClick={createSession}>
                    สร้างรอบสอบ
                </Button>
            </DialogActions>
        </Dialog>
    );
}
