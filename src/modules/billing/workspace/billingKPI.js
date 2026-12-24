
// src/modules/billing/workspace/billingKPI.js

export function renderBillingKPI(state) {

    // ใช้ข้อมูลบิลทั้งหมด ไม่เปลี่ยนตัวเลข KPI ตามการค้นหา
    const bills = state.bills || [];

    // =====================================
    // Helper: แปลงวันที่เป็น YYYY-MM-DD
    // =====================================

    function getDateOnly(value) {

        if (!value) return null;

        if (value instanceof Date) {
            const year = value.getFullYear();
            const month = String(value.getMonth() + 1).padStart(2, "0");
            const day = String(value.getDate()).padStart(2, "0");

            return `${year}-${month}-${day}`;
        }

        const text = String(value).trim();

        const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

        if (match) {
            return `${match[1]}-${match[2]}-${match[3]}`;
        }

        return null;
    }

    // =====================================
    // Current Date
    // =====================================

    const now = new Date();

    const today =
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    // =====================================
    // KPI Calculation
    // =====================================

    const total = bills.length;

    const unpaid = bills.filter(
        bill => bill.Status === "Unpaid"
    ).length;

    const paid = bills.filter(
        bill => bill.Status === "Paid"
    ).length;

    const pendingVerification = bills.filter(
        bill => bill.Status === "PendingVerification"
    ).length;

    // ค้างชำระเมื่อเลยกำหนดและยังไม่ชำระ
    // รายการที่รอตรวจสอบจะไม่นับเป็นค้างชำระ
    const overdue = bills.filter(bill => {

        if (
            bill.Status === "Paid" ||
            bill.Status === "PendingVerification"
        ) {
            return false;
        }

        if (bill.Status === "Overdue") {
            return true;
        }

        const dueDate = getDateOnly(bill.DueDate);

        return dueDate !== null && dueDate < today;

    }).length;

    // =====================================
    // Total Amount
    // =====================================

    const totalAmount = bills.reduce(
        (sum, bill) => {

            const amount =
                bill.TotalAmount ??
                bill.Amount ??
                0;

            return sum + Number(amount || 0);

        },
        0
    );

    const formattedAmount =
        totalAmount.toLocaleString("th-TH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    // =====================================
    // Render KPI
    // =====================================

    return `

        <div class="meter-kpi-grid">

            <!-- Total Bills -->
            <div class="card kpi-card">

                <div class="kpi-title">
                    ใบแจ้งหนี้ทั้งหมด
                </div>

                <div class="kpi-value">
                    ${total.toLocaleString("th-TH")}
                </div>

            </div>

            <!-- Unpaid -->
            <div class="card kpi-card">

                <div class="kpi-title">
                    ยังไม่ชำระ
                </div>

                <div class="kpi-value warning">
                    ${unpaid.toLocaleString("th-TH")}
                </div>

            </div>

            <!-- Pending Verification -->
            <div class="card kpi-card">

                <div class="kpi-title">
                    รอตรวจสอบการชำระเงิน
                </div>

                <div class="kpi-value info">
                    ${pendingVerification.toLocaleString("th-TH")}
                </div>

            </div>

            <!-- Overdue -->
            <div class="card kpi-card">

                <div class="kpi-title">
                    ค้างชำระ
                </div>

                <div class="kpi-value danger">
                    ${overdue.toLocaleString("th-TH")}
                </div>

            </div>

            <!-- Total Amount -->
            <div class="card kpi-card">

                <div class="kpi-title">
                    ยอดเรียกเก็บทั้งหมด
                </div>

                <div class="kpi-value">
                    ${formattedAmount}
                    <span>บาท</span>
                </div>

            </div>

        </div>

    `;

}
