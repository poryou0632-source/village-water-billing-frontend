
export function parseBillDate(value) {
    if (value instanceof Date) {
        return new Date(value.getTime());
    }

    if (value === null || value === undefined || value === "") {
        return new Date(NaN);
    }

    const text = String(value).trim();

    // รองรับวันที่จาก MySQL เช่น 2026-12-23
    // โดยใช้เวลาท้องถิ่นเพื่อป้องกันวันที่คลาดเคลื่อน
    const dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (dateOnly) {
        const [, year, month, day] = dateOnly;

        const date = new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        );

        if (
            date.getFullYear() !== Number(year) ||
            date.getMonth() !== Number(month) - 1 ||
            date.getDate() !== Number(day)
        ) {
            return new Date(NaN);
        }

        return date;
    }

    return new Date(text);
}
