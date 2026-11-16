// src/modules/billing/workspace/billingKPI.js

export function renderBillingKPI(state) {

    const bills =
        state.filteredBills ||
        state.bills ||
        [];

    const total =
        bills.length;

    const unpaid =
        bills.filter(
            bill => bill.Status === "Unpaid"
        ).length;

    const paid =
        bills.filter(
            bill => bill.Status === "Paid"
        ).length;

    const overdue =
        bills.filter(
            bill => bill.Status === "Overdue"
        ).length;

    const totalAmount =
        bills.reduce(
            (sum, bill) =>
                sum + Number(bill.TotalAmount || 0),
            0
        );

    return `

        <div class="meter-kpi-grid">

            <div class="card kpi-card">

                <div class="kpi-title">
                    ใบแจ้งหนี้ทั้งหมด
                </div>

                <div class="kpi-value">
                    ${total}
                </div>

            </div>

            <div class="card kpi-card">

                <div class="kpi-title">
                    ยังไม่ชำระ
                </div>

                <div class="kpi-value warning">
                    ${unpaid}
                </div>

            </div>

            <div class="card kpi-card">

                <div class="kpi-title">
                    ชำระแล้ว
                </div>

                <div class="kpi-value success">
                    ${paid}
                </div>

            </div>

            <div class="card kpi-card">

                <div class="kpi-title">
                    ค้างชำระ
                </div>

                <div class="kpi-value danger">
                    ${overdue}
                </div>

            </div>

            <div class="card kpi-card">

                <div class="kpi-title">
                    ยอดเรียกเก็บรวม
                </div>

                <div class="kpi-value">
                    ${totalAmount.toLocaleString("th-TH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    })}
                    บาท
                </div>

            </div>

        </div>

    `;

}