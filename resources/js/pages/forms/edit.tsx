import { useEffect, useState } from 'react';
import { Box, Tabs, Tab, Breadcrumbs, Typography } from '@mui/material';
import TabEdit from '@/components/forms/edit/TabEdit';
import TabSession from '@/components/forms/edit/TabSession';
import { Link, usePage, router } from '@inertiajs/react';
import AuthLayout from '@/layouts/AuthLayout';

export default function Edit({ formData, exams }) {
    const { url } = usePage();        // <-- ดึงจาก usePage() ไม่ใช่ props

    const [tabActive, setTabActive] = useState(0);

    useEffect(() => {
        const search = url.split("?")[1];    // เอาเฉพาะ query string
        if (!search) return;

        const params = new URLSearchParams(search);
        const tab = params.get("tab");

        if (tab !== null) {
            const tabIndex = parseInt(tab, 10);
            if (!isNaN(tabIndex)) setTabActive(tabIndex);
        }
    }, [url]);


    // --- เวลาเปลี่ยนแท็บ ให้เปลี่ยน URL (ไม่ reload) ---
    const handleChange = (event, newValue) => {
        setTabActive(newValue);

        router.get(url.split("?")[0],         // path เดิม เช่น /forms/xxx/edit
            { tab: newValue },                // query string ใหม่
            {
                preserveState: true,
                replace: true,               // ไม่สร้าง history record เพิ่ม
            }
        );
    };

    return (
        <AuthLayout>
            <Tabs
                sx={{ mb: 4 }}
                value={tabActive}
                onChange={handleChange}
                centered
                indicatorColor="secondary"
                textColor="inherit"
                variant="fullWidth"
            >
                <Tab label="แก้ไขแบบทดสอบ" />
                <Tab label="การจัดสอบ" />
            </Tabs>

            {tabActive === 0 && <TabEdit formData={formData} />}
            {tabActive === 1 && <TabSession id={formData.id} exams={exams} tab={tabActive} />}
        </AuthLayout>
    );
}
