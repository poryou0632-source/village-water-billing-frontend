// src/modules/meter/workspace/workspaceKPI.js

export function renderWorkspaceKPI(state) {
    const readings = state.readings || [];

    // คำนวณค่าเฉลี่ยจากรายการที่ยืนยันแล้วและมีปริมาณใช้น้ำ
    const completedReadings = readings.filter(
        reading =>
            reading.Status === "Confirmed" &&
            reading.UsageUnit != null
    );

    const average = completedReadings.length
        ? (
            completedReadings.reduce(
                (sum, reading) => sum + Number(reading.UsageUnit || 0),
                0
            ) / completedReadings.length
        ).toFixed(1)
        : "0.0";

    // แจ้งเตือนรายการที่มีปริมาณใช้น้ำสูงกว่า 200 หน่วย
    const alerts = readings.filter(
        reading =>
            reading.UsageUnit != null &&
            Number(reading.UsageUnit) > 200
    ).length;

    return `
        <div class="meter-kpi-grid">
            <div class="card kpi-card">
                <div class="kpi-title">💧 ใช้น้ำเฉลี่ย</div>
                <div class="kpi-value">${average} m³</div>
            </div>

            <div class="card kpi-card">
                <div class="kpi-title">📌 ตรวจสอบความผิดปกติ</div>
                <div class="kpi-value danger">${alerts}</div>
            </div>
        </div>
    `;
}