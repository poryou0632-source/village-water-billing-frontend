
export function renderBillingKPI(state) {

    // Backend กรองบิลตาม BillingMonth มาให้แล้ว
    const bills = state.bills || [];

    // =====================================
    // Current Date
    // =====================================

    const now = new Date();

    const today =
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    // =====================================
    // Helper: Date Only
    // =====================================

    function getDateOnly(value) {

        if (!value) return null;

        if (value instanceof Date) {
            return [
                value.getFullYear(),
                String(value.getMonth() + 1).padStart(2, "0"),
                String(value.getDate()).padStart(2, "0")
            ].join("-");
        }

        const match = String(value)
            .trim()
            .match(/^(\d{4})-(\d{2})-(\d{2})/);

        return match
            ? `${match[1]}-${match[2]}-${match[3]}`
            : null;
    }

    // =====================================
    // KPI Calculation
    // =====================================

    const total = bills.length;

    const unpaid = bills.filter(
        bill => bill.Status === "Unpaid"
    ).length;

    const pendingVerification = bills.filter(
        bill => bill.Status === "PendingVerification"
    ).length;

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
            return sum + Number(
                bill.Amount ??
                bill.TotalAmount ??
                0
            );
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

            <div class="card kpi-card">
                <div class="kpi-title">
                    บิลค่าน้ำทั้งหมด
                </div>
                <div class="kpi-value">
                    ${total.toLocaleString("th-TH")}
                </div>
            </div>

            <div class="card kpi-card">
                <div class="kpi-title">
                    ยังไม่ชำระ
                </div>
                <div class="kpi-value warning">
                    ${unpaid.toLocaleString("th-TH")}
                </div>
            </div>

            <div class="card kpi-card">
                <div class="kpi-title">
                    รอตรวจสอบการชำระเงิน
                </div>
                <div class="kpi-value info">
                    ${pendingVerification.toLocaleString("th-TH")}
                </div>
            </div>

            <div class="card kpi-card">
                <div class="kpi-title">
                    ค้างชำระ
                </div>
                <div class="kpi-value danger">
                    ${overdue.toLocaleString("th-TH")}
                </div>
            </div>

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
