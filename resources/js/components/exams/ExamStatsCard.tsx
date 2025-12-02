// ExamStatsCard.jsx
import { Card, CardContent, Typography, Stack, LinearProgress } from "@mui/material";

export function ExamStatsCard({ title, value, subtitle, progress }) {
    return (
        <Card
            sx={{
                p: 2,
                borderRadius: 3,
                boxShadow: "0 4px 15px rgba(0,0,0,0.08)",
                flex: 1,
                minWidth: 220,
            }}
        >
            <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                    {title}
                </Typography>

                <Typography variant="h4" fontWeight={700} sx={{ my: 1 }}>
                    {value}
                </Typography>

                {subtitle && (
                    <Typography variant="body2" color="text.secondary">
                        {subtitle}
                    </Typography>
                )}

                {progress !== undefined && (
                    <LinearProgress
                        variant="determinate"
                        value={progress}
                        sx={{ mt: 2, borderRadius: 2, height: 8 }}
                    />
                )}
            </CardContent>
        </Card>
    );
}
