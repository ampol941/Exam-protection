import {
    Dialog, DialogActions, DialogContent, DialogTitle,
    Button, TextField, Alert, Box
} from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { LoadingButton } from "@mui/lab";
import { useForm } from "@inertiajs/react";
import dayjs from "dayjs";
import { useEffect } from "react";

export default function EditSessionDialog({ open, onClose, session, formId }) {
    const { data, setData, put, processing, errors, reset } = useForm({
        title: '',
        start_date: '',
        end_date: '',
    });

    useEffect(() => {
        if (session) {
            setData({
                title: session.title ?? '',
                start_date: session.start_date ?? '',
                end_date: session.end_date ?? '',
            });
        }
    }, [session]);

    const handleSubmit = () => {
        put(`/forms/${formId}/exams/${session.id}`, {
            onSuccess: () => {
                onClose();
                reset();
            },
        });
    };

    return (
        <Dialog open={open} onClose={() => !processing && onClose()} maxWidth="sm" fullWidth>
            <DialogTitle>แก้ไขรอบสอบ</DialogTitle>

            <DialogContent dividers>
                {errors.general && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {errors.general}
                    </Alert>
                )}

                <TextField
                    fullWidth
                    label="ชื่อรอบสอบ"
                    value={data.title}
                    onChange={(e) => setData('title', e.target.value)}
                    error={!!errors.title}
                    helperText={errors.title}
                    sx={{ mb: 3 }}
                    disabled={processing}
                />

                <Box sx={{ mb: 3 }}>
                    <DateTimePicker
                        label="เวลาเริ่มสอบ"
                        value={data.start_date ? dayjs(data.start_date) : null}
                        onChange={(v) => setData('start_date', v ? v.format('YYYY-MM-DD HH:mm:ss') : '')}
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
                    value={data.end_date ? dayjs(data.end_date) : null}
                    onChange={(v) => setData('end_date', v ? v.format('YYYY-MM-DD HH:mm:ss') : '')}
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
                <Button onClick={onClose} disabled={processing}>
                    ยกเลิก
                </Button>
                <LoadingButton
                    variant="contained"
                    onClick={handleSubmit}
                    loading={processing}
                >
                    บันทึก
                </LoadingButton>
            </DialogActions>
        </Dialog>
    );
}