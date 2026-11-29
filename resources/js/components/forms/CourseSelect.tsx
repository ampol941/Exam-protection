import { Box, Link as MuiLink, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Link } from '@inertiajs/react';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';

// จาก FormController::courseOptions(): รายวิชาที่ครูคนนี้สอน
export type CourseOption = { id: number; label: string; detail: string; archived: boolean };

type Props = {
    courses: CourseOption[];
    value: number | null;
    error?: string;
    onChange: (id: number | null) => void;
};

/**
 * เลือกรายวิชาของข้อสอบ: นักเรียนจะเห็นข้อสอบนี้ในหน้ารายวิชานั้น และนักเรียนที่ลงทะเบียนเข้าสอบได้โดยไม่ต้องเลือกชั้นเรียน
 */
export default function CourseSelect({ courses, value, error, onChange }: Props) {
    return (
        <Box sx={{ mt: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <MenuBookOutlinedIcon color="primary" fontSize="small" />
                <Typography fontWeight={600}>รายวิชา</Typography>
            </Stack>
            <TextField
                select
                fullWidth
                size="small"
                value={value ?? ''}
                onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
                error={!!error}
                helperText={
                    error ||
                    (courses.length
                        ? 'นักเรียนจะเห็นข้อสอบนี้ในหน้ารายวิชา และนักเรียนที่ลงทะเบียนวิชานี้เข้าสอบได้โดยไม่ต้องเลือกชั้นเรียน'
                        : undefined)
                }
                SelectProps={{ displayEmpty: true }}
            >
                <MenuItem value="">
                    <em>ไม่อยู่ในรายวิชา</em>
                </MenuItem>
                {courses.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                        <Box>
                            <Typography>{c.label}</Typography>
                            <Typography variant="caption" color="text.secondary">
                                {c.detail}
                                {c.archived && ' • จบภาคแล้ว'}
                            </Typography>
                        </Box>
                    </MenuItem>
                ))}
            </TextField>
            {courses.length === 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, mx: 1.75 }}>
                    คุณยังไม่มีรายวิชาที่สอน สร้างได้ที่{' '}
                    <MuiLink component={Link} href="/courses">
                        หน้ารายวิชา
                    </MuiLink>{' '}
                    หรือให้ผู้ดูแลระบบมอบรายวิชาให้
                </Typography>
            )}
        </Box>
    );
}
