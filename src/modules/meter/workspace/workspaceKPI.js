// src/modules/meter/workspace/workspaceKPI.js

export function renderWorkspaceKPI(state) {

    // ใช้ข้อมูลทั้งหมด ไม่ใช่ข้อมูลหลัง Search
    const readings = state.readings || [];

    // ==========================
    // KPI
    // ==========================

    const total =
        readings.length;

    const completed =
        readings.filter(
            r => r.Status === "Verified"
        ).length;

    const remaining =
        total - completed;

    // ==========================
    // Average Usage
    // คำนวณเฉพาะรายการที่บันทึกแล้ว
    // ==========================

    const completedReadings =
        readings.filter(
            r =>
                r.Status === "Confirmed" &&
                r.UsageUnit !== null
        );

    const average =
        completedReadings.length > 0

            ? (

                completedReadings.reduce(

                    (sum, r) =>

                        sum + Number(r.UsageUnit || 0),

                    0

                ) / completedReadings.length

            ).toFixed(1)

            : "0.0";

    // ==========================
    // Alerts
    // Current ต้องไม่น้อยกว่า Previous
    // ==========================

    const alerts =
        readings.filter(r =>

            r.CurrentReading !== null &&

            Number(r.CurrentReading) <

            Number(r.PreviousReading)

        ).length;

    return `

<div class="meter-kpi-grid">

    <div class="card kpi-card">

        <div class="kpi-title">

            👥 ผู้ใช้น้ำทั้งหมด

        </div>

        <div class="kpi-value">

            ${total}

        </div>

    </div>

    <div class="card kpi-card">

        <div class="kpi-title">

            ✅ บันทึกแล้ว

        </div>

        <div class="kpi-value success">

            ${completed}

        </div>

    </div>

    <div class="card kpi-card">

        <div class="kpi-title">

            ⏳ รอดำเนินการ

        </div>

        <div class="kpi-value warning">

            ${remaining}

        </div>

    </div>

    <div class="card kpi-card">

        <div class="kpi-title">

            💧 ใช้น้ำเฉลี่ย

        </div>

        <div class="kpi-value">

            ${average} m³

        </div>

    </div>

    <div class="card kpi-card">

        <div class="kpi-title">

            📌 ตรวจสอบความผิดปกติ

        </div>

        <div class="kpi-value danger">

            ${alerts}

        </div>

    </div>

</div>

`;

}