
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatMoney(value) {
    return Number(value ?? 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatMonth(value) {
    if (!value) return "-";

    const date = new Date(`${String(value).slice(0, 7)}-01T00:00:00`);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("th-TH", {
        month: "long",
        year: "numeric"
    });
}

function statusLabel(status) {
    const labels = {
        Unpaid: "ค้างชำระ",
        Paid: "ชำระแล้ว",
        PendingVerification: "รอตรวจสอบ",
        Overdue: "เกินกำหนด"
    };

    return labels[status] || status || "-";
}

export function renderPrintCenterGrid(state) {
    const bills = state.filteredBills ?? [];
    const selected = new Set(
        (state.selectedBillIds ?? []).map(String)
    );

    if (state.loading) {
        return `<div class="pc-empty">กำลังโหลดรายการบิล...</div>`;
    }

    if (!bills.length) {
        return `<div class="pc-empty">ไม่พบรายการบิล</div>`;
    }

    return `
        <div class="pc-table-wrap">
            <table class="pc-table">
                <thead>
                    <tr>
                        <th>
                            <input
                                type="checkbox"
                                id="pcSelectAll"
                                aria-label="เลือกบิลทั้งหมดในรายการ"
                                ${bills.length && bills.every(
                                    bill => selected.has(String(bill.BillID))
                                ) ? "checked" : ""}
                            >
                        </th>
                        <th>เลขที่บิล</th>
                        <th>บ้านเลขที่</th>
                        <th>รหัสลูกบ้าน</th>
                        <th>ชื่อผู้ใช้น้ำ</th>
                        <th>เดือนที่เรียกเก็บ</th>
                        <th>ยอดเงิน</th>
                        <th>สถานะ</th>
                        <th>การพิมพ์</th>
                    </tr>
                </thead>

                <tbody>
                    ${bills.map(bill => {
                        const id = String(bill.BillID);
                        const result = state.printResults?.[id];

                        return `
                            <tr>
                                <td>
                                    <input
                                        type="checkbox"
                                        class="pc-select-bill"
                                        data-id="${escapeHTML(id)}"
                                        ${selected.has(id) ? "checked" : ""}
                                    >
                                </td>
                                <td>${escapeHTML(bill.BillID)}</td>
                                <td>${escapeHTML(bill.HouseNo)}</td>
                                <td>${escapeHTML(bill.CustomerCode)}</td>
                                <td>${escapeHTML(bill.CustomerName)}</td>
                                <td>${escapeHTML(formatMonth(bill.BillingMonth))}</td>
                                <td>${formatMoney(bill.Amount)} บาท</td>
                                <td>${escapeHTML(statusLabel(bill.Status))}</td>
                                <td>${escapeHTML(result?.message || "ยังไม่พิมพ์")}</td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
        </div>
    `;
}
