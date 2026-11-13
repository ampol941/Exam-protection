import { useState } from 'react';
import { Badge, Box, Button, Divider, IconButton, List, ListItemButton, ListItemText, Popover, Typography } from '@mui/material';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';
import { router, usePage } from '@inertiajs/react';
import { formatDateTime } from '@/components/courses/status';

type Item = { id: string; title: string; body: string; kind: string; read: boolean; created_at: string };
type Summary = { unread: number; items: Item[] } | null;

/**
 * กระดิ่งแจ้งเตือน ข้อมูลมากับทุกหน้า (shared prop "notifications") จึงอัปเดตทุกครั้งที่เปลี่ยนหน้า
 */
export default function NotificationBell() {
    const summary = (usePage().props as { notifications?: Summary }).notifications;
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);

    if (!summary) return null;

    const open = (item: Item) => {
        setAnchor(null);
        router.post(`/notifications/${item.id}/open`);
    };

    return (
        <>
            <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label={`การแจ้งเตือน ${summary.unread} รายการที่ยังไม่อ่าน`}>
                <Badge badgeContent={summary.unread} color="error" max={99}>
                    <NotificationsNoneRoundedIcon />
                </Badge>
            </IconButton>
            <Popover
                open={anchor !== null}
                anchorEl={anchor}
                onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{ paper: { sx: { width: 360, maxWidth: 'calc(100vw - 32px)', borderRadius: 3 } } }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5 }}>
                    <Typography fontWeight={700}>การแจ้งเตือน</Typography>
                    {summary.unread > 0 && (
                        <Button size="small" onClick={() => router.post('/notifications/read-all', {}, { preserveScroll: true, preserveState: true })}>
                            อ่านทั้งหมดแล้ว
                        </Button>
                    )}
                </Box>
                <Divider />
                {summary.items.length === 0 ? (
                    <Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                        ยังไม่มีการแจ้งเตือน
                    </Typography>
                ) : (
                    <List disablePadding sx={{ maxHeight: 420, overflowY: 'auto' }}>
                        {summary.items.map((item) => (
                            <ListItemButton key={item.id} onClick={() => open(item)} divider sx={{ alignItems: 'flex-start', bgcolor: item.read ? undefined : 'action.hover' }}>
                                {!item.read && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', mt: 1, mr: 1.25, flexShrink: 0 }} />}
                                <ListItemText
                                    primary={item.title}
                                    secondary={
                                        <>
                                            {item.body && <span style={{ display: 'block' }}>{item.body}</span>}
                                            <span>{formatDateTime(item.created_at)}</span>
                                        </>
                                    }
                                    primaryTypographyProps={{ fontWeight: item.read ? 400 : 600, sx: { overflowWrap: 'anywhere' } }}
                                    sx={{ ml: item.read ? 2.25 : 0, my: 0 }}
                                />
                            </ListItemButton>
                        ))}
                    </List>
                )}
            </Popover>
        </>
    );
}
