
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// =====================================
// Format Money
// =====================================

function formatMoney(value) {
    return Number(value ?? 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// =====================================
// Format Billing Month
// ใช้ BillingMonth เป็นหลัก
// ไม่ใช้ Date ป้องกันปัญหา Timezone
// =====================================
function formatMonth(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("th-TH", {
        timeZone: "Asia/Bangkok",
        month: "long",
        year: "numeric"
    });
}

// =====================================
// Bill Status
// =====================================

function statusLabel(status) {
    const labels = {
        Unpaid: "ยังไม่ชำระ",
        Paid: "ชำระแล้ว",
        PendingVerification: "รอตรวจสอบ",
        Overdue: "ค้างชำระ"
    };

    return labels[status] || status || "-";
}

// =====================================
// Print Status
// =====================================

function printStatus(result) {
    if (!result) {
        return {
            label: "ยังไม่พิมพ์",
            className: "not-printed",
            detail: ""
        };
    }

    switch (result.status) {
        case "pending":
            return {
                label: "รอพิมพ์",
                className: "pending",
                detail: ""
            };

        case "connecting":
            return {
                label: "กำลังเชื่อมต่อเครื่องพิมพ์",
                className: "connecting",
                detail: "กรุณาเลือก MP210 ในหน้าต่าง Bluetooth"
            };

        case "printing":
            return {
                label: "กำลังพิมพ์",
                className: "printing",
                detail: ""
            };

        case "success":
            return {
                label: "พิมพ์สำเร็จ",
                className: "success",
                detail: result.printedAt
                    ? `เวลา ${new Date(result.printedAt).toLocaleTimeString("th-TH")}`
                    : ""
            };

        case "cancelled":
            return {
                label: "ยกเลิกการเชื่อมต่อ",
                className: "cancelled",
                detail: result.error || "ผู้ใช้ยกเลิกการเลือกเครื่องพิมพ์"
            };

        case "failed":
            return {
                label: "พิมพ์ไม่สำเร็จ",
                className: "failed",
                detail: result.error || "ไม่ทราบสาเหตุ"
            };

        default:
            return {
                label: "ยังไม่พิมพ์",
                className: "not-printed",
                detail: ""
            };
    }
}

// =====================================
// Render Grid
// =====================================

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

    const allSelected = bills.every(
        bill => selected.has(String(bill.BillID))
    );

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
                                ${allSelected ? "checked" : ""}
                            >
                        </th>

                        <th>เลขที่บิล</th>
                        <th>บ้านเลขที่</th>
                        <th>รหัสลูกบ้าน</th>
                        <th>ชื่อผู้ใช้น้ำ</th>
                        <th>เดือนที่เรียกเก็บ</th>
                        <th>ยอดเงิน</th>
                        <th>สถานะบิล</th>
                        <th>สถานะการพิมพ์</th>
                    </tr>
                </thead>

                <tbody>
                    ${bills.map(bill => {
                        const id = String(bill.BillID);
                        const result = state.printResults?.[id];
                        const printing = printStatus(result);

                        // BillingMonth เป็นเดือนที่เรียกเก็บ
                        const billingMonth =
                            bill.BillingMonth ??
                            bill.BillMonth ??
                            null;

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

                                <td>
                                    ${escapeHTML(formatMonth(billingMonth))}
                                </td>

                                <td>
                                    ${formatMoney(bill.Amount)} บาท
                                </td>

                                <td>
                                    ${escapeHTML(statusLabel(bill.Status))}
                                </td>

                                <td>
                                    <div class="pc-print-status ${printing.className}">
                                        <span>${escapeHTML(printing.label)}</span>

                                        ${
                                            printing.detail
                                                ? `<small>${escapeHTML(printing.detail)}</small>`
                                                : ""
                                        }
                                    </div>
                                </td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>

            </table>
        </div>
    `;
}
