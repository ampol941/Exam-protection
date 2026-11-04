import { useEffect, useState } from 'react';
import {
    Alert,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';

type Props = {
    open: boolean;
    current: number;
    min: number;
    max: number;
    inProgressCount: number;
    loading?: boolean;
    error?: string | null;
    onClose: () => void;
    onConfirm: (minutes: number) => void;
};

const PRESETS = [30, 45, 60, 90, 120, 180];

/**
 * ตั้งเวลาสอบจากหน้าคุมสอบ มีผลกับผู้เข้าสอบทุกคนทันที รวมถึงคนที่กำลังสอบอยู่
 */
export default function TimeLimitDialog({ open, current, min, max, inProgressCount, loading, error, onClose, onConfirm }: Props) {
    const [minutes, setMinutes] = useState<number>(current);

    useEffect(() => {
        if (open) setMinutes(current);
    }, [open, current]);

    const valid = Number.isInteger(minutes) && minutes >= min && minutes <= max;
    const reducing = valid && minutes < current;

    return (
        <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="xs">
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TimerOutlinedIcon color="primary" />
                ตั้งเวลาสอบ
            </DialogTitle>
            <DialogContent dividers>
                <Typography variant="body2" sx={{ mb: 2 }}>
                    เวลาสอบตอนนี้: <b>{current} นาที</b>
                </Typography>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                    {PRESETS.map((m) => (
                        <Chip
                            key={m}
                            label={`${m} นาที`}
                            color={minutes === m ? 'primary' : 'default'}
                            variant={minutes === m ? 'filled' : 'outlined'}
                            onClick={() => setMinutes(m)}
                        />
                    ))}
                </Stack>

                <TextField
                    type="number"
                    label="จำนวนนาที"
                    size="small"
                    fullWidth
                    value={Number.isNaN(minutes) ? '' : minutes}
                    onChange={(e) => setMinutes(parseInt(e.target.value, 10))}
                    inputProps={{ min, max, step: 1 }}
                    error={!valid}
                    helperText={!valid ? `กรุณาระบุ ${min} - ${max} นาที` : 'นับจากเวลาที่ผู้เข้าสอบแต่ละคนกดเริ่มทำข้อสอบ'}
                />

                {inProgressCount > 0 && (
                    <Alert severity={reducing ? 'warning' : 'info'} sx={{ mt: 2 }}>
                        มีผู้เข้าสอบกำลังทำข้อสอบอยู่ {inProgressCount} คน เวลาใหม่จะมีผลกับทุกคนทันที
                        {reducing && ' ระบบจะไม่ให้ลดเวลา ถ้ามีคนเหลือเวลาไม่ถึง 5 นาที'}
                    </Alert>
                )}

                {error && (
                    <Alert severity="error" sx={{ mt: 2 }}>
                        {error}
                    </Alert>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={loading}>
                    ยกเลิก
                </Button>
                <Button
                    variant="contained"
                    onClick={() => onConfirm(minutes)}
                    disabled={loading || !valid || minutes === current}
                    startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <TimerOutlinedIcon />}
                >
                    บันทึกเวลาสอบ
                </Button>
            </DialogActions>
        </Dialog>
    );
}
