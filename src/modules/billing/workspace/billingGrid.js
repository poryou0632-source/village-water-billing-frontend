
// src/modules/billing/workspace/billingGrid.js

export function renderBillingGrid(state) {

    const bills = state.filteredBills || [];

    if (!bills.length) {
        return `
            <div class="card empty-state">
                <h3>ไม่พบข้อมูลใบแจ้งหนี้</h3>
                <p>ลองเปลี่ยนเดือนหรือเงื่อนไขการค้นหา</p>
            </div>
        `;
    }

    return `
        <div class="card">
            <div class="table-wrapper">

                <table class="table billing-table">

                    <thead>
                        <tr>
                            <th>รหัสผู้ใช้น้ำ</th>
                            <th>ผู้ใช้น้ำ</th>
                            <th>หน่วยใช้น้ำ</th>
                            <th>ค่าน้ำ</th>
                            <th>กำหนดชำระ</th>
                            <th>สถานะ</th>
                            <th>จัดการ</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${bills.map(renderRow).join("")}
                    </tbody>

                </table>

            </div>
        </div>
    `;
}


// =====================================
// Render Row
// =====================================

function renderRow(bill) {

    const usage = Number(bill.UsageUnit ?? 0);

    const waterCharge = Number(
        bill.WaterCharge ?? (usage * 6)
    );

    return `
        <tr>

            <td>
                <strong>
                    ${escapeHTML(bill.CustomerCode ?? "-")}
                </strong>
            </td>

            <td>
                ${escapeHTML(bill.CustomerName ?? "-")}
            </td>

            <td>
                ${usage.toLocaleString("th-TH")}
            </td>

            <td>
                <strong>
                    ${formatMoney(waterCharge)}
                </strong>
            </td>

            <td>
                ${formatDate(bill.DueDate)}
            </td>

            <td>
                <span class="status-badge ${statusClass(bill.Status)}">
                    ${statusText(bill.Status)}
                </span>
            </td>

            <td>
                <div class="billing-actions">

                    <button
                        type="button"
                        class="btn btn-sm btn-outline btn-billing-detail"
                        data-id="${escapeHTML(bill.BillID ?? "")}"
                    >
                        ดูรายละเอียด
                    </button>

                    <button
                        type="button"
                        class="btn btn-sm btn-primary btn-print-bill"
                        data-id="${escapeHTML(bill.BillID ?? "")}"
                    >
                        พิมพ์ใบแจ้งหนี้
                    </button>

                </div>
            </td>

        </tr>
    `;
}


// =====================================
// Format Money
// =====================================

function formatMoney(value) {

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "0.00";
    }

    return number.toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}


// =====================================
// Format Date
// =====================================

function formatDate(value) {

    if (!value) return "-";

    const match = String(value).match(
        /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (match) {

        const [, year, month, day] = match;

        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        ).toLocaleDateString("th-TH");
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "-";
    }

    return date.toLocaleDateString("th-TH");
}


// =====================================
// Status Text
// =====================================

function statusText(status) {

    switch (status) {

        case "Paid":
            return "ชำระแล้ว";

        case "Overdue":
            return "ค้างชำระ";

        case "PendingVerification":
            return "รอตรวจสอบ";

        case "Cancelled":
            return "ยกเลิก";

        case "Unpaid":
        default:
            return "ยังไม่ชำระ";
    }
}


// =====================================
// Status Class
// =====================================

function statusClass(status) {

    switch (status) {

        case "Paid":
            return "success";

        case "Overdue":
        case "Cancelled":
            return "danger";

        case "PendingVerification":
            return "info";

        case "Unpaid":
        default:
            return "warning";
    }
}


// =====================================
// Escape HTML
// =====================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

}
