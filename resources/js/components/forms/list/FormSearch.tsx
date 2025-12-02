// components/forms/FormSearch.jsx
import { TextField, Box } from "@mui/material";

export default function FormSearch({ search, setSearch }) {
    return (
        <Box sx={{ mb: 3 }}>
            <TextField
                fullWidth
                placeholder="ค้นหาแบบฟอร์ม..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ borderRadius: 2 }}
            />
        </Box>
    );
}
