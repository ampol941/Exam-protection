import { useState } from 'react';
import {
    Autocomplete,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
    createFilterOptions,
} from '@mui/material';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import { csrfHeaders } from '@/lib/csrf';

export type Classroom = { id: number; name: string; room: string; label: string };
type Option = Classroom & { create?: boolean };

type Props = {
    classrooms: Classroom[];
    value: number[];
    error?: string;
    onChange: (ids: number[]) => void;
    helperText?: string;
};

const filter = createFilterOptions<Option>({ stringify: (o) => o.label });
const tidy = (s: string) => s.trim().replace(/\s+/g, ' ');
const byLabel = (a: Classroom, b: Classroom) => a.label.localeCompare(b.label, 'th', { numeric: true });

/**
 * แยกข้อความที่พิมพ์เป็นชั้นกับห้อง: "ชอธ. 3/1" → ชั้น "ชอธ." ห้อง "3/1"
 */
function splitTyped(text: string): { name: string; room: string } {
    const match = tidy(text).match(/^(.*?)\s*(\d+\/\d+)$/);
    if (match && match[1]) return { name: match[1], room: match[2] };
    return { name: tidy(text), room: '' };
}

/**
 * เลือกชั้นเรียนที่ให้สอบแบบทดสอบนี้ เพิ่มชั้นและห้องใหม่ได้ทันที
 */
export default function ClassroomSelect({ classrooms, value, error, onChange, helperText }: Props) {
    const [options, setOptions] = useState<Classroom[]>(classrooms);
    const [draft, setDraft] = useState<{ name: string; room: string } | null>(null);
    const [saving, setSaving] = useState(false);
    const [createError, setCreateError] = useState<{ name?: string; room?: string; other?: string }>({});
    const selected = options.filter((c) => value.includes(c.id));

    const openDialog = (text: string) => {
        setCreateError({});
        setDraft(splitTyped(text));
    };

    const createClassroom = async () => {
        if (!draft) return;
        setSaving(true);
        setCreateError({});
        try {
            const response = await fetch('/forms/classrooms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...csrfHeaders() },
                credentials: 'same-origin',
                body: JSON.stringify({ name: tidy(draft.name), room: tidy(draft.room) }),
            });
            const data = await response.json();
            if (!response.ok) {
                setCreateError({
                    name: data?.errors?.name?.[0],
                    room: data?.errors?.room?.[0],
                    other: data?.errors ? undefined : data?.message || 'เพิ่มชั้นเรียนไม่สำเร็จ',
                });
                return;
            }

            setOptions((prev) => (prev.some((c) => c.id === data.id) ? prev : [...prev, data].sort(byLabel)));
            onChange([...new Set([...value, data.id])]);
            setDraft(null);
        } catch {
            setCreateError({ other: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองอีกครั้ง' });
        } finally {
            setSaving(false);
        }
    };

    const preview = draft ? tidy(`${draft.name} ${draft.room}`) : '';

    return (
        <Box sx={{ mt: 3, p: 2, borderRadius: 2, border: (theme) => `1px solid ${theme.palette.divider}` }}>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <GroupsOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="subtitle2" fontWeight={600}>
                        ชั้นเรียนที่สอบ
                    </Typography>
                </Stack>
                <Button size="small" onClick={() => openDialog('')}>
                    + เพิ่มชั้นเรียน
                </Button>
            </Stack>

            <Autocomplete<Option, true, false, false>
                multiple
                options={options}
                value={selected}
                getOptionLabel={(o) => o.label}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                filterOptions={(opts, params) => {
                    const filtered = filter(opts, params);
                    const text = tidy(params.inputValue);
                    if (text && !opts.some((o) => o.label === text)) {
                        filtered.push({ id: -1, name: text, room: '', label: text, create: true });
                    }
                    return filtered;
                }}
                renderOption={(props, option) => (
                    <li {...props} key={option.create ? `create-${option.label}` : option.id}>
                        {option.create ? `+ เพิ่มชั้นเรียน "${option.label}"` : option.label}
                    </li>
                )}
                renderTags={(tags, getTagProps) =>
                    tags.map((tag, index) => {
                        const { key, ...rest } = getTagProps({ index });
                        return <Chip key={key} label={tag.label} size="small" {...rest} />;
                    })
                }
                onChange={(_, next) => {
                    const toCreate = next.find((o) => o.create);
                    if (toCreate) {
                        openDialog(toCreate.label);
                        return;
                    }
                    onChange(next.map((o) => o.id));
                }}
                renderInput={(params) => (
                    <TextField
                        {...params}
                        size="small"
                        placeholder={selected.length ? '' : 'เลือกหรือพิมพ์ชั้นเรียน เช่น ชอธ. 3/1'}
                        error={!!error}
                        helperText={error || helperText || 'นักเรียนในชั้นที่เลือกจะเห็นข้อสอบนี้ในหน้าหลักและเข้าสอบได้ ถ้าไม่เลือก จะไม่มีนักเรียนคนใดเข้าสอบได้'}
                    />
                )}
            />

            <Dialog open={draft !== null} onClose={() => !saving && setDraft(null)} fullWidth maxWidth="xs">
                <DialogTitle>เพิ่มชั้นเรียน</DialogTitle>
                <DialogContent>
                    <Stack
                        component="form"
                        id="classroom-create-form"
                        spacing={2}
                        sx={{ mt: 1 }}
                        onSubmit={(e) => {
                            // Dialog อยู่ใน portal แต่ event ยังส่งต่อไปถึงฟอร์มแบบทดสอบที่ครอบอยู่ใน React
                            e.preventDefault();
                            e.stopPropagation();
                            createClassroom();
                        }}
                    >
                        <TextField
                            label="ชั้นเรียน"
                            placeholder="เช่น ชอธ. หรือ ม.3"
                            required
                            autoFocus
                            fullWidth
                            value={draft?.name ?? ''}
                            onChange={(e) => setDraft((d) => d && { ...d, name: e.target.value })}
                            error={!!createError.name}
                            helperText={createError.name}
                            inputProps={{ maxLength: 100 }}
                        />
                        <TextField
                            label="ห้อง"
                            placeholder="เช่น 3/1"
                            fullWidth
                            value={draft?.room ?? ''}
                            onChange={(e) => setDraft((d) => d && { ...d, room: e.target.value })}
                            error={!!createError.room}
                            helperText={createError.room || 'ปล่อยว่างได้ถ้าชั้นนี้ไม่แบ่งห้อง'}
                            inputProps={{ maxLength: 20 }}
                        />
                        {preview && (
                            <Typography variant="body2" color="text.secondary">
                                นักเรียนจะเห็นเป็น <b>{preview}</b>
                            </Typography>
                        )}
                        {createError.other && (
                            <Typography variant="body2" color="error">
                                {createError.other}
                            </Typography>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDraft(null)} disabled={saving}>
                        ยกเลิก
                    </Button>
                    <Button type="submit" form="classroom-create-form" variant="contained" disabled={saving || !tidy(draft?.name ?? '')}>
                        เพิ่ม
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
