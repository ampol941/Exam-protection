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
import AlarmAddIcon from '@mui/icons-material/AlarmAdd';

type Props = {
    open: boolean;
    /** เช่น "ทั้งรอบสอบ" หรือชื่อนักเรียน */
    targetLabel: string;
    /** เพิ่มได้อีกกี่นาที */
    remaining: number;
    maxTotal: number;
    loading?: boolean;
    error?: string | null;
    onClose: () => void;
    onConfirm: (minutes: number) => void;
};

const PRESETS = [5, 10, 15, 20, 30];

export default function ExtendTimeDialog({ open, targetLabel, remaining, maxTotal, loading, error, onClose, onConfirm }: Props) {
    const [minutes, setMinutes] = useState<number>(Math.min(5, remaining) || 0);

    useEffect(() => {
        if (open) setMinutes(Math.min(5, remaining) || 0);
    }, [open, remaining]);

    const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= remaining;

    return (
        <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="xs">
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AlarmAddIcon color="primary" />
                เพิ่มเวลาสอบ
            </DialogTitle>
            <DialogContent dividers>
                <Typography variant="body2" sx={{ mb: 1 }}>
                    เพิ่มเวลาให้: <b>{targetLabel}</b>
                </Typography>

                {remaining < 1 ? (
                    <Alert severity="warning">เพิ่มเวลาครบ {maxTotal} นาทีแล้ว ไม่สามารถเพิ่มได้อีก</Alert>
                ) : (
                    <>
                        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 2 }}>
                            เพิ่มได้อีกไม่เกิน {remaining} นาที (เวลาที่เพิ่มรวมทั้งหมดต่อคนไม่เกิน {maxTotal} นาที)
                        </Typography>

                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                            {PRESETS.filter((m) => m <= remaining).map((m) => (
                                <Chip
                                    key={m}
                                    label={`+${m} นาที`}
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
                            inputProps={{ min: 1, max: remaining, step: 1 }}
                            error={!valid}
                            helperText={!valid ? `กรุณาระบุ 1 - ${remaining} นาที` : ' '}
                        />
                    </>
                )}

                {error && (
                    <Alert severity="error" sx={{ mt: 1 }}>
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
                    disabled={loading || remaining < 1 || !valid}
                    startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <AlarmAddIcon />}
                >
                    เพิ่มเวลา
                </Button>
            </DialogActions>
        </Dialog>
    );
}
