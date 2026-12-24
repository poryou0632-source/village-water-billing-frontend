
export function parseBillDate(value) {

    if (value instanceof Date) {
        return new Date(value.getTime());
    }

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return new Date(NaN);
    }

    const text = String(value).trim();

    // รองรับ MySQL DATE และ DATETIME
    // เช่น:
    // 2026-11-13
    // 2026-11-13 00:00:00
    // 2026-11-13T17:00:00.000Z
    // ใช้วันที่ด้านหน้าเป็นหลัก ไม่แปลง timezone ซ้ำ

    const dateMatch = text.match(
        /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/
    );

    if (dateMatch) {

        const [, year, month, day] = dateMatch;

        const y = Number(year);
        const m = Number(month);
        const d = Number(day);

        const date = new Date(y, m - 1, d);

        // ตรวจสอบวันที่ว่าถูกต้องจริง
        if (
            date.getFullYear() !== y ||
            date.getMonth() !== m - 1 ||
            date.getDate() !== d
        ) {
            return new Date(NaN);
        }

        return date;
    }

    // รองรับรูปแบบวันที่อื่นที่ไม่ใช่ YYYY-MM-DD
    return new Date(text);
}
