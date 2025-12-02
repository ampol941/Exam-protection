// utils/getExamStatus.js
import dayjs from "dayjs";

export const getExamStatus = (start, end) => {
    const now = dayjs();
    if (now.isBefore(dayjs(start))) return "waiting";
    if (now.isAfter(dayjs(end))) return "closed";
    return "open";
};
