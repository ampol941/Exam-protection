import { Autocomplete, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { Head, Link, useForm } from '@inertiajs/react';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import ClassroomSelect, { type Classroom } from '@/components/forms/ClassroomSelect';
import { COURSE_STATUS, type CourseStatus } from '@/components/courses/status';

type Term = { id: number; label: string; is_current: boolean };
type Subject = { id: number; code: string; name: string };
type CourseData = {
    id: number;
    academic_term_id: number;
    subject_code: string;
    subject_name: string;
    title: string;
    description: string | null;
    status: CourseStatus;
    classroom_ids: number[];
};

type Props = { terms: Term[]; classrooms: Classroom[]; subjects: Subject[]; course: CourseData | null };

export default function CourseForm({ terms, classrooms, subjects, course }: Props) {
    const editing = course !== null;
    const form = useForm({
        academic_term_id: (course?.academic_term_id ?? terms.find((t) => t.is_current)?.id ?? terms[0]?.id ?? '') as number | '',
        subject_code: course?.subject_code ?? '',
        subject_name: course?.subject_name ?? '',
        title: course && course.title !== course.subject_name ? course.title : '',
        description: course?.description ?? '',
        status: (course?.status ?? 'draft') as CourseStatus,
        classroom_ids: course?.classroom_ids ?? ([] as number[]),
    });
    const known = subjects.find((s) => s.code === form.data.subject_code.trim().toUpperCase());

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        // วิชาที่มีอยู่แล้วใช้ชื่อเดิมเสมอ (ช่องชื่อถูกล็อก)
        form.transform((d) => ({ ...d, subject_name: known ? known.name : d.subject_name }));
        if (editing) form.put(`/courses/${course.id}`);
        else form.post('/courses');
    };

    return (
        <AuthLayout>
            <Head title={editing ? 'ตั้งค่ารายวิชา' : 'สร้างรายวิชา'} />
            <PageHeader
                title={editing ? 'ตั้งค่ารายวิชา' : 'สร้างรายวิชาใหม่'}
                subtitle={editing ? 'แก้ไขข้อมูลรายวิชา ชั้นเรียน และสถานะ' : 'กรอกข้อมูลรายวิชา เพิ่มบทเรียนและข้อสอบได้ในขั้นถัดไป'}
            />

            <Paper component="form" onSubmit={submit} variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
                <Stack spacing={2.5}>
                    <TextField
                        select
                        label="ภาคเรียน"
                        required
                        value={form.data.academic_term_id}
                        onChange={(e) => form.setData('academic_term_id', Number(e.target.value))}
                        error={!!form.errors.academic_term_id}
                        helperText={form.errors.academic_term_id}
                    >
                        {terms.map((t) => (
                            <MenuItem key={t.id} value={t.id}>
                                {t.label}
                                {t.is_current ? ' (ปัจจุบัน)' : ''}
                            </MenuItem>
                        ))}
                    </TextField>

                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                        <Autocomplete
                            freeSolo
                            options={subjects}
                            getOptionLabel={(o) => (typeof o === 'string' ? o : o.code)}
                            renderOption={(props, o) => (
                                <li {...props} key={o.id}>
                                    <Box>
                                        <Typography fontWeight={600}>{o.code}</Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            {o.name}
                                        </Typography>
                                    </Box>
                                </li>
                            )}
                            filterOptions={(opts, { inputValue }) => {
                                const q = inputValue.trim().toLowerCase();
                                return q ? opts.filter((o) => o.code.toLowerCase().includes(q) || o.name.toLowerCase().includes(q)) : opts;
                            }}
                            inputValue={form.data.subject_code}
                            onInputChange={(_, value) => form.setData('subject_code', value)}
                            onChange={(_, value) => {
                                if (value && typeof value !== 'string') {
                                    form.setData((d) => ({ ...d, subject_code: value.code, subject_name: value.name }));
                                }
                            }}
                            sx={{ flex: 1 }}
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                    label="รหัสวิชา"
                                    required
                                    placeholder="เช่น 20204-2001"
                                    error={!!form.errors.subject_code}
                                    helperText={form.errors.subject_code || 'เลือกจากวิชาที่มี หรือพิมพ์รหัสใหม่'}
                                />
                            )}
                        />
                        <TextField
                            label="ชื่อวิชา"
                            required
                            value={known ? known.name : form.data.subject_name}
                            onChange={(e) => form.setData('subject_name', e.target.value)}
                            disabled={!!known}
                            error={!!form.errors.subject_name}
                            helperText={form.errors.subject_name || (known ? 'วิชานี้มีในระบบแล้ว ผู้ดูแลแก้ชื่อได้ที่หน้าผู้ดูแลระบบ' : ' ')}
                            sx={{ flex: 2 }}
                        />
                    </Stack>

                    <TextField
                        label="ชื่อรายวิชาที่แสดง"
                        value={form.data.title}
                        onChange={(e) => form.setData('title', e.target.value)}
                        placeholder={known?.name || form.data.subject_name || 'ใช้ชื่อวิชา'}
                        error={!!form.errors.title}
                        helperText={form.errors.title || 'ปล่อยว่างเพื่อใช้ชื่อวิชา ใส่ถ้าต้องการแยกกลุ่ม เช่น "คอมพิวเตอร์ฯ (กลุ่มเช้า)"'}
                    />

                    <TextField
                        label="คำอธิบายรายวิชา"
                        multiline
                        minRows={3}
                        value={form.data.description}
                        onChange={(e) => form.setData('description', e.target.value)}
                        error={!!form.errors.description}
                        helperText={form.errors.description}
                    />

                    <TextField
                        select
                        label="สถานะ"
                        value={form.data.status}
                        onChange={(e) => form.setData('status', e.target.value as CourseStatus)}
                        helperText={COURSE_STATUS[form.data.status].hint}
                    >
                        {(Object.keys(COURSE_STATUS) as CourseStatus[]).map((s) => (
                            <MenuItem key={s} value={s}>
                                {COURSE_STATUS[s].label}
                            </MenuItem>
                        ))}
                    </TextField>
                </Stack>

                <ClassroomSelect
                    classrooms={classrooms}
                    value={form.data.classroom_ids}
                    error={form.errors.classroom_ids}
                    onChange={(ids) => form.setData('classroom_ids', ids)}
                    helperText="นักเรียนในชั้นที่เลือกลงทะเบียนอัตโนมัติ รวมถึงคนที่สมัครเข้าชั้นภายหลัง ถ้าเอาชั้นออก นักเรียนที่ลงทะเบียนผ่านชั้นนั้นจะถูกถอน"
                />

                <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 3 }}>
                    <Button component={Link} href={editing ? `/courses/${course.id}` : '/courses'} color="inherit">
                        ยกเลิก
                    </Button>
                    <Button type="submit" variant="contained" disabled={form.processing} sx={{ fontWeight: 600 }}>
                        {editing ? 'บันทึก' : 'สร้างรายวิชา'}
                    </Button>
                </Stack>
            </Paper>
        </AuthLayout>
    );
}
