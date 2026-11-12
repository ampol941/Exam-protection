import { Box, Button, Checkbox, FormControlLabel, IconButton, Stack, Typography } from '@mui/material';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { formatBytes } from './status';

export type FileInfo = { id: number; name: string; size: number; mime?: string; url: string };

export const FILE_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.odt,.odp,.ods,.txt,.csv,.zip,.jpg,.jpeg,.png,.gif,.webp,.mp3';
// ต้องไม่เกิน post_max_size / client_max_body_size ของเซิร์ฟเวอร์ (docs/DEPLOYMENT.md ตั้งไว้ 100 MB)
export const MAX_UPLOAD_BYTES = 90 * 1024 * 1024;

type Props = {
    label?: string;
    existing: FileInfo[];
    removeIds: number[];
    onRemoveIdsChange: (ids: number[]) => void;
    files: File[];
    onFilesChange: (files: File[]) => void;
    maxFiles: number;
    errors: Record<string, string | undefined>;
};

/**
 * แนบไฟล์: ไฟล์เดิม (ติ๊กเพื่อลบ) และไฟล์ใหม่ที่จะอัปโหลด ใช้กับบทเรียน โจทย์งาน และงานที่นักเรียนส่ง
 */
export default function FileField({ label = 'ไฟล์แนบ', existing, removeIds, onRemoveIdsChange, files, onFilesChange, maxFiles, errors }: Props) {
    const remaining = maxFiles - (existing.length - removeIds.length) - files.length;
    const uploadBytes = files.reduce((sum, f) => sum + f.size, 0);
    const fileErrors = Object.entries(errors)
        .filter(([key, message]) => key.startsWith('files') && message)
        .map(([, message]) => message as string);

    return (
        <Box>
            <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>
                {label}
            </Typography>
            {existing.map((file) => {
                const removing = removeIds.includes(file.id);
                return (
                    <FormControlLabel
                        key={file.id}
                        sx={{ display: 'flex', textDecoration: removing ? 'line-through' : 'none' }}
                        control={
                            <Checkbox
                                size="small"
                                checked={removing}
                                onChange={(e) => onRemoveIdsChange(e.target.checked ? [...removeIds, file.id] : removeIds.filter((id) => id !== file.id))}
                            />
                        }
                        label={
                            <Typography variant="body2">
                                ลบ {file.name} ({formatBytes(file.size)})
                            </Typography>
                        }
                    />
                );
            })}
            {files.map((file, index) => (
                <Stack key={index} direction="row" alignItems="center" spacing={1}>
                    <AttachFileIcon fontSize="small" color="action" />
                    <Typography variant="body2" sx={{ flex: 1, overflowWrap: 'anywhere' }}>
                        {file.name} ({formatBytes(file.size)})
                    </Typography>
                    <IconButton size="small" onClick={() => onFilesChange(files.filter((_, i) => i !== index))} aria-label="เอาไฟล์ออก">
                        <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                </Stack>
            ))}
            <Button component="label" size="small" startIcon={<AttachFileIcon />} disabled={remaining <= 0} sx={{ mt: 1 }}>
                เลือกไฟล์
                <input
                    hidden
                    type="file"
                    multiple
                    accept={FILE_ACCEPT}
                    onChange={(e) => {
                        const picked = Array.from(e.target.files ?? []).slice(0, Math.max(0, remaining));
                        onFilesChange([...files, ...picked]);
                        e.target.value = '';
                    }}
                />
            </Button>
            <Typography variant="caption" color="text.secondary" display="block">
                PDF, Word, PowerPoint, Excel, รูปภาพ, ZIP, MP3 ไฟล์ละไม่เกิน 20 MB สูงสุด {maxFiles} ไฟล์
            </Typography>
            {uploadBytes > MAX_UPLOAD_BYTES && (
                <Typography variant="caption" color="error" display="block">
                    ไฟล์ใหม่รวมกัน {formatBytes(uploadBytes)} เกิน 90 MB ต่อการบันทึกหนึ่งครั้ง ให้บันทึกบางไฟล์ก่อน แล้วค่อยเพิ่มไฟล์ที่เหลือ
                </Typography>
            )}
            {fileErrors.map((message) => (
                <Typography key={message} variant="caption" color="error" display="block">
                    {message}
                </Typography>
            ))}
        </Box>
    );
}

export function tooLarge(files: File[]): boolean {
    return files.reduce((sum, f) => sum + f.size, 0) > MAX_UPLOAD_BYTES;
}

export function FileList({ files }: { files: FileInfo[] }) {
    return (
        <Stack spacing={0.5}>
            {files.map((file) => (
                // ไม่ใช่หน้า Inertia: เปิดไฟล์ในแท็บใหม่
                <Button
                    key={file.id}
                    component="a"
                    href={file.url}
                    target="_blank"
                    rel="noopener"
                    startIcon={<AttachFileIcon />}
                    sx={{ justifyContent: 'flex-start', textAlign: 'left', overflowWrap: 'anywhere' }}
                >
                    {file.name} ({formatBytes(file.size)})
                </Button>
            ))}
        </Stack>
    );
}
