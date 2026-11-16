
 // src/modules/billing/workspace/billingDetailModal.js

export function openBillingDetailModal(bill) {
    closeBillingDetailModal();

    const overlay = document.createElement("div");
    overlay.className = "billing-modal-overlay";

    // Escape ข้อมูลก่อนแสดงใน HTML เพื่อป้องกัน HTML injection
    const escapeHTML = (value) => {
        return String(value ?? "-").replace(/[&<>"']/g, (char) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    };

    const usage = Number(bill.UsageUnit ?? 0);

    const waterCharge = Number(
        bill.WaterCharge ?? (usage * 6)
    );

    const totalAmount = Number(
        bill.Amount ?? bill.TotalAmount ?? waterCharge
    );

    overlay.innerHTML = `
        <div class="billing-modal">
            <div class="billing-modal-header">
                <h2>รายละเอียดใบแจ้งหนี้</h2>

                <button
                    type="button"
                    class="billing-modal-close"
                    id="closeBillingModal"
                    aria-label="ปิดหน้าต่าง"
                >
                    ✕
                </button>
            </div>

            <div class="billing-modal-body">
                <table class="billing-detail-table">
                    <tr>
                        <th>Reference</th>
                        <td>${escapeHTML(bill.ReferenceNo ?? "-")}</td>
                    </tr>

                    <tr>
                        <th>รหัสผู้ใช้น้ำ</th>
                        <td>${escapeHTML(bill.CustomerCode)}</td>
                    </tr>

                    <tr>
                        <th>ชื่อผู้ใช้น้ำ</th>
                        <td>${escapeHTML(bill.CustomerName)}</td>
                    </tr>

                    <tr>
                        <th>บ้านเลขที่</th>
                        <td>${escapeHTML(bill.HouseNo)}</td>
                    </tr>

                    <tr>
                        <th>เบอร์โทร</th>
                        <td>${escapeHTML(bill.Phone)}</td>
                    </tr>

                    <tr>
                        <th>เลขมิเตอร์</th>
                        <td>${escapeHTML(bill.MeterNo)}</td>
                    </tr>

                    <tr>
                        <th>เดือนที่เรียกเก็บ</th>
                        <td>${formatBillingMonth(
                            bill.BillingMonth ?? bill.BillMonth
                        )}</td>
                    </tr>

                    <tr>
                        <th>เลขมิเตอร์ครั้งก่อน</th>
                        <td>${formatNumber(bill.PreviousReading)}</td>
                    </tr>

                    <tr>
                        <th>เลขมิเตอร์ปัจจุบัน</th>
                        <td>${formatNumber(bill.CurrentReading)}</td>
                    </tr>

                    <tr>
                        <th>หน่วยใช้น้ำ</th>
                        <td>${formatNumber(usage)}</td>
                    </tr>

                    <tr>
                        <th>อัตราค่าน้ำ</th>
                        <td>6.00 บาท/หน่วย</td>
                    </tr>

                    <tr>
                        <th>ค่าน้ำ</th>
                        <td>${formatMoney(waterCharge)} บาท</td>
                    </tr>

                    <tr>
                        <th><strong>รวมเงิน</strong></th>
                        <td>
                            <strong>${formatMoney(totalAmount)} บาท</strong>
                        </td>
                    </tr>

                    <tr>
                        <th>วันที่ออกใบแจ้งหนี้</th>
                        <td>${formatDate(bill.IssueDate)}</td>
                    </tr>

                    <tr>
                        <th>กำหนดชำระ</th>
                        <td>${formatDate(bill.DueDate)}</td>
                    </tr>

                    <tr>
                        <th>สถานะ</th>
                        <td>
                            <span class="status-badge ${statusClass(bill.Status)}">
                                ${statusText(bill.Status)}
                            </span>
                        </td>
                    </tr>
                </table>
            </div>

            <div class="billing-modal-footer">
                <button
                    type="button"
                    class="btn btn-secondary"
                    id="closeBillingModal2"
                >
                    ปิด
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    overlay
        .querySelector("#closeBillingModal")
        ?.addEventListener("click", closeBillingDetailModal);

    overlay
        .querySelector("#closeBillingModal2")
        ?.addEventListener("click", closeBillingDetailModal);

    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) {
            closeBillingDetailModal();
        }
    });

    document.addEventListener("keydown", handleEscape);
}

// =====================================
// Close Modal
// =====================================

export function closeBillingDetailModal() {
    document
        .querySelector(".billing-modal-overlay")
        ?.remove();

    document.removeEventListener("keydown", handleEscape);
}

// =====================================
// ESC Handler
// =====================================

function handleEscape(event) {
    if (event.key === "Escape") {
        closeBillingDetailModal();
    }
}

// =====================================
// Money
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
// Number
// =====================================

function formatNumber(value) {
    if (value === null || value === undefined || value === "") {
        return "-";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "-";
    }

    return number.toLocaleString("th-TH", {
        maximumFractionDigits: 3
    });
}

// =====================================
// Date
// =====================================

function formatDate(value) {
    if (!value) return "-";

    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
        const [, year, month, day] = match;

        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        ).toLocaleDateString("th-TH", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "-";
    }

    return date.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
}

// =====================================
// Billing Month
// =====================================

function formatBillingMonth(value) {
    if (!value) return "-";

    const match = String(value).match(/^(\d{4})-(\d{2})/);

    if (match) {
        const date = new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            1
        );

        return date.toLocaleDateString("th-TH", {
            month: "long",
            year: "numeric"
        });
    }

    return formatDate(value);
}

// =====================================
// Status Text
// =====================================

function statusText(status) {
    switch (status) {
        case "Paid":
            return "ชำระแล้ว";
        case "Overdue":
            return "เกินกำหนดชำระ";
        case "PendingVerification":
            return "รอตรวจสอบการชำระ";
        case "Cancelled":
            return "ยกเลิกใบแจ้งหนี้";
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
