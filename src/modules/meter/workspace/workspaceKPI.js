
export function renderWorkspaceKPI(state) {
    const readings = Array.isArray(state.readings)
        ? state.readings
        : [];

    // จัดกลุ่มรายการตามลูกบ้าน เพื่อไม่นับบ้านซ้ำ
    const households = new Map();

    readings.forEach((reading) => {
        const householdKey =
            reading.CustomerID ??
            reading.CustomerCode ??
            reading.HouseNo;

        if (householdKey == null) return;

        const key = String(householdKey);

        if (!households.has(key)) {
            households.set(key, []);
        }

        households.get(key).push(reading);
    });

    const householdList = Array.from(households.values());

    const totalHouseholds = householdList.length;

    // นับบ้านที่ทุกรายการมิเตอร์ได้รับการยืนยันแล้ว
    const completedHouseholds = householdList.filter((items) =>
        items.length > 0 &&
        items.every((item) => item.Status === "Confirmed")
    ).length;

    // บ้านที่ยังมีรายการมิเตอร์ที่ไม่ได้รับการยืนยัน
    const pendingHouseholds =
        totalHouseholds - completedHouseholds;

    // นับบ้านที่มีปริมาณใช้น้ำเกิน 200 หน่วย
    const abnormalHouseholds = householdList.filter((items) =>
        items.some((item) =>
            item.UsageUnit != null &&
            Number(item.UsageUnit) > 200
        )
    ).length;

    // ค่าเฉลี่ยการใช้น้ำจากรายการที่ยืนยันแล้ว
    const completedReadings = readings.filter(
        (reading) =>
            reading.Status === "Confirmed" &&
            reading.UsageUnit != null &&
            Number.isFinite(Number(reading.UsageUnit))
    );

    const average = completedReadings.length
        ? (
            completedReadings.reduce(
                (sum, reading) =>
                    sum + Number(reading.UsageUnit),
                0
            ) / completedReadings.length
        ).toFixed(1)
        : "0.0";

    const progressPercent = totalHouseholds > 0
        ? Math.round(
            (completedHouseholds / totalHouseholds) * 100
        )
        : 0;

    return `
        <div class="meter-kpi-grid">

            <div class="card kpi-card">
                <div class="kpi-title">🏠 บ้านทั้งหมด</div>
                <div class="kpi-value">${totalHouseholds}</div>
                <div class="kpi-description">จำนวนบ้านในเดือนที่เลือก</div>
            </div>

            <div class="card kpi-card">
                <div class="kpi-title">✅ บันทึกแล้ว</div>
                <div class="kpi-value">${completedHouseholds}</div>
                <div class="kpi-description">บ้านที่ยืนยันครบแล้ว</div>
            </div>

            <div class="card kpi-card">
                <div class="kpi-title">⏳ รอดำเนินการ</div>
                <div class="kpi-value">${pendingHouseholds}</div>
                <div class="kpi-description">บ้านที่ยังบันทึกไม่ครบ</div>
            </div>

            <div class="card kpi-card">
                <div class="kpi-title">⚠️ รายการผิดปกติ</div>
                <div class="kpi-value danger">${abnormalHouseholds}</div>
                <div class="kpi-description">บ้านที่ใช้น้ำเกิน 200 หน่วย</div>
            </div>

            <div class="card kpi-card">
                <div class="kpi-title">💧 ใช้น้ำเฉลี่ย</div>
                <div class="kpi-value">${average} m³</div>
                <div class="kpi-description">เฉลี่ยจากรายการที่ยืนยันแล้ว</div>
            </div>

        </div>

        <div class="workspace-progress">
            <div class="progress-header">
                <span>ความคืบหน้าการบันทึกมิเตอร์</span>
                <strong>${progressPercent}%</strong>
            </div>

            <div class="progress">
                <div
                    class="progress-bar"
                    role="progressbar"
                    aria-valuenow="${progressPercent}"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    style="width: ${progressPercent}%"
                ></div>
            </div>

            <div class="progress-footer">
                <span>ยืนยันแล้ว ${completedHouseholds} บ้าน</span>
                <span>ทั้งหมด ${totalHouseholds} บ้าน</span>
            </div>
        </div>
    `;
}
