// src/modules/resident/residentDashboard.js

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatMoney(value) {
    return Number(value || 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function getStatus(status) {
    const value = String(status || "").toLowerCase();

    if (value === "paid") {
        return {
            label: "ชำระแล้ว",
            className: "success"
        };
    }

    if (value === "pendingverification") {
        return {
            label: "รอตรวจสอบ",
            className: "warning"
        };
    }

    if (value === "overdue") {
        return {
            label: "เกินกำหนด",
            className: "danger"
        };
    }

    return {
        label: "ค้างชำระ",
        className: "danger"
    };
}

function statCard(label, value, icon, description = "") {
    return `
        <div class="card stat-card">
            <div class="stat-dial" aria-hidden="true"></div>
            <div class="stat-label">${label}</div>
            <div class="stat-value">${value}</div>
            <div class="stat-description">
                ${description}
            </div>
        </div>
    `;
}

export function renderResidentDashboard(root, response) {
    // รองรับทั้งรูปแบบ {data: {...}} และข้อมูลโดยตรง
    const data = response?.data ?? response ?? {};

    const totalBills = Number(
        data.totalBills ?? data.total ?? 0
    );

    const unpaidBills = Number(
        data.unpaidBills ?? data.unpaid ?? 0
    );

    const pendingBills = Number(
        data.pendingBills ?? data.pendingVerification ?? 0
    );

    const paidBills = Number(
        data.paidBills ?? data.paid ?? 0
    );

    const outstandingAmount = Number(
        data.outstandingAmount ?? data.totalOutstanding ?? 0
    );

    const recentBills = Array.isArray(data.recentBills)
        ? data.recentBills
        : [];

    root.innerHTML = `
        <div class="module-header">
            <div>
                <h2>ภาพรวมการใช้น้ำของฉัน</h2>
                <p>ตรวจสอบบิลค่าน้ำและสถานะการชำระเงิน</p>
            </div>
        </div>

        <div class="stat-grid">

            ${statCard(
                "บิลทั้งหมด",
                totalBills,
                "file-text",
                "จำนวนบิลทั้งหมด"
            )}

            ${statCard(
                "ค้างชำระ",
                unpaidBills,
                "alert-circle",
                "บิลที่ยังไม่ได้ชำระ"
            )}

            ${statCard(
                "รอตรวจสอบ",
                pendingBills,
                "clock",
                "รอเจ้าหน้าที่ตรวจสอบ"
            )}

            ${statCard(
                "ชำระแล้ว",
                paidBills,
                "check-circle",
                "บิลที่ชำระเรียบร้อย"
            )}

        </div>

        <div class="card" style="padding:20px; margin-bottom:20px;">
            <div class="stat-label">ยอดค้างชำระทั้งหมด</div>

            <div class="stat-value">
                ฿${formatMoney(outstandingAmount)}
            </div>

            <p style="color:var(--muted); font-size:0.85rem;">
                ยอดรวมจากบิลที่ยังต้องชำระ
            </p>
        </div>

        <div class="card" style="padding:20px;">

            <div class="module-header">
                <div>
                    <h3>บิลค่าน้ำล่าสุด</h3>
                    <p>รายการบิลค่าน้ำของคุณ</p>
                </div>
            </div>

            <div id="residentRecentBills"></div>

        </div>
    `;

    const billsEl = root.querySelector("#residentRecentBills");

    if (recentBills.length === 0) {
        billsEl.innerHTML = `
            <div class="empty-state">
                <p>ยังไม่มีรายการบิลค่าน้ำ</p>
            </div>
        `;
        return;
    }

    billsEl.innerHTML = `
        <div style="overflow-x:auto;">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>รอบบิล</th>
                        <th>ยอดเงิน</th>
                        <th>วันครบกำหนด</th>
                        <th>สถานะ</th>
                    </tr>
                </thead>

                <tbody>
                    ${recentBills.map((bill) => {
                        const status = getStatus(bill.BillStatus ?? bill.Status);

                        return `
                            <tr>
                                <td>
                                    ${escapeHTML(
                                        bill.BillingMonth ??
                                        bill.BillMonth ??
                                        "-"
                                    )}
                                </td>

                                <td>
                                    ฿${formatMoney(
                                        bill.TotalAmount ?? bill.Amount
                                    )}
                                </td>

                                <td>
                                    ${formatDate(bill.DueDate)}
                                </td>

                                <td>
                                    <span class="badge badge-${status.className}">
                                        ${status.label}
                                    </span>
                                </td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
        </div>
    `;
}