import { Box, Chip, IconButton, Paper, Stack, Typography } from '@mui/material';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import PushPinIcon from '@mui/icons-material/PushPin';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RichText from './RichText';
import { formatDateTime } from './status';

export type Announcement = { id: number; title: string; body: string | null; pinned: boolean; author: string | null; created_at: string };

/**
 * รายการประกาศของรายวิชา ครูส่ง onEdit/onDelete มาเพื่อแสดงปุ่มจัดการ
 */
export default function AnnouncementList({
    items,
    onEdit,
    onDelete,
}: {
    items: Announcement[];
    onEdit?: (a: Announcement) => void;
    onDelete?: (a: Announcement) => void;
}) {
    return (
        <Stack spacing={1.5}>
            {items.map((a) => (
                <Paper key={a.id} variant="outlined" sx={{ p: 2, borderRadius: 3, borderColor: a.pinned ? 'warning.light' : undefined }}>
                    <Stack direction="row" spacing={1.5} alignItems="flex-start">
                        <CampaignOutlinedIcon color={a.pinned ? 'warning' : 'primary'} sx={{ mt: 0.25 }} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Typography fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                                    {a.title}
                                </Typography>
                                {a.pinned && <Chip size="small" color="warning" icon={<PushPinIcon />} label="ปักหมุด" />}
                            </Stack>
                            <Typography variant="caption" color="text.secondary">
                                {a.author ?? 'ครู'} • {formatDateTime(a.created_at)}
                            </Typography>
                            {a.body && (
                                <Box sx={{ mt: 1 }}>
                                    <RichText text={a.body} />
                                </Box>
                            )}
                        </Box>
                        {(onEdit || onDelete) && (
                            <Stack direction="row">
                                {onEdit && (
                                    <IconButton size="small" onClick={() => onEdit(a)} aria-label="แก้ไขประกาศ">
                                        <EditOutlinedIcon fontSize="small" />
                                    </IconButton>
                                )}
                                {onDelete && (
                                    <IconButton size="small" onClick={() => onDelete(a)} aria-label="ลบประกาศ">
                                        <DeleteOutlineIcon fontSize="small" />
                                    </IconButton>
                                )}
                            </Stack>
                        )}
                    </Stack>
                </Paper>
            ))}
        </Stack>
    );
}
