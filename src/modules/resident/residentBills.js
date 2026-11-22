
import { fetchResidentBills } from "../../api/residentApi.js";

function formatCurrency(value) {
    const amount = Number(value ?? 0);

    return amount.toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function getBillStatus(bill) {
    const status = String(
        bill.BillStatus ??
        bill.Status ??
        bill.status ??
        ""
    ).toLowerCase();

    if (
        status.includes("paid") ||
        status.includes("ชำระแล้ว")
    ) {
        return {
            label: "ชำระแล้ว",
            className: "badge-success"
        };
    }

    if (
        status.includes("pendingverification") ||
        status.includes("pending_verification") ||
        status.includes("รอตรวจสอบ")
    ) {
        return {
            label: "รอตรวจสอบการชำระ",
            className: "badge-warning"
        };
    }

    if (
        status.includes("overdue") ||
        status.includes("ค้างชำระ")
    ) {
        return {
            label: "เกินกำหนด",
            className: "badge-danger"
        };
    }

    return {
        label: "รอชำระ",
        className: "badge-warning"
    };
}

function getBillAmount(bill) {
    return (
        bill.TotalAmount ??
        bill.Amount ??
        bill.WaterCharge ??
        bill.totalAmount ??
        0
    );
}

function getBillMonth(bill) {
    return (
        bill.BillingMonth ??
        bill.BillMonth ??
        bill.Month ??
        bill.billingMonth ??
        "-"
    );
}

function renderBillTable(bills) {
    if (!Array.isArray(bills) || bills.length === 0) {
        return `
            <div class="card">
                <div class="empty-state">
                    <div class="empty-state-icon">▤</div>
                    <h3>ยังไม่มีรายการบิลค่าน้ำ</h3>
                    <p>เมื่อมีการออกใบแจ้งค่าน้ำ รายการจะแสดงที่หน้านี้</p>
                </div>
            </div>
        `;
    }

    return `
        <div class="card">
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>เลขที่บิล</th>
                            <th>ประจำเดือน</th>
                            <th>หน่วยน้ำ</th>
                            <th>ยอดชำระ</th>
                            <th>วันครบกำหนด</th>
                            <th>สถานะ</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${bills.map((bill) => {
                            const status = getBillStatus(bill);

                            return `
                                <tr>
                                    <td>
                                        <strong>
                                            ${bill.BillID ?? bill.ReferenceNo ?? "-"}
                                        </strong>
                                    </td>

                                    <td>${getBillMonth(bill)}</td>

                                    <td>
                                        ${bill.UsageUnit ?? bill.usageUnit ?? "-"}
                                    </td>

                                    <td class="amount-cell">
                                        ฿${formatCurrency(getBillAmount(bill))}
                                    </td>

                                    <td>${formatDate(
                                        bill.DueDate ?? bill.dueDate
                                    )}</td>

                                    <td>
                                        <span class="badge ${status.className}">
                                            ${status.label}
                                        </span>
                                    </td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function renderSummary(bills) {
    const list = Array.isArray(bills) ? bills : [];

    const unpaidBills = list.filter((bill) => {
        const status = getBillStatus(bill).label;
        return status === "รอชำระ" || status === "เกินกำหนด";
    });

    const pendingBills = list.filter(
        (bill) => getBillStatus(bill).label === "รอตรวจสอบการชำระ"
    );

    const totalOutstanding = unpaidBills.reduce(
        (sum, bill) => sum + Number(getBillAmount(bill) || 0),
        0
    );

    return `
        <div class="stat-grid">
            <div class="card stat-card">
                <div class="stat-label">บิลทั้งหมด</div>
                <div class="stat-value">${list.length}</div>
                <div class="stat-meta">รายการ</div>
            </div>

            <div class="card stat-card">
                <div class="stat-label">บิลรอชำระ</div>
                <div class="stat-value">${unpaidBills.length}</div>
                <div class="stat-meta">รายการ</div>
            </div>

            <div class="card stat-card">
                <div class="stat-label">รอตรวจสอบ</div>
                <div class="stat-value">${pendingBills.length}</div>
                <div class="stat-meta">รายการ</div>
            </div>

            <div class="card stat-card">
                <div class="stat-label">ยอดค้างชำระ</div>
                <div class="stat-value">
                    ฿${formatCurrency(totalOutstanding)}
                </div>
                <div class="stat-meta">บาท</div>
            </div>
        </div>
    `;
}

function unwrapBills(response) {
    const data = response?.data ?? response;

    if (Array.isArray(data)) return data;

    if (Array.isArray(data?.bills)) return data.bills;

    if (Array.isArray(data?.items)) return data.items;

    return [];
}

export async function mountResidentBillsModule(root) {
    if (!root) return;

    root.innerHTML = `
        <section class="page-section">
            <div class="page-header">
                <div>
                    <h2>บิลค่าน้ำของฉัน</h2>
                    <p>ตรวจสอบรายการใบแจ้งค่าน้ำและยอดที่ต้องชำระ</p>
                </div>

                <button
                    type="button"
                    class="btn btn-secondary"
                    id="refreshResidentBills"
                >
                    ↻ รีเฟรชข้อมูล
                </button>
            </div>

            <div id="residentBillsContent">
                <div class="card">
                    <p>กำลังโหลดข้อมูลบิลค่าน้ำ...</p>
                </div>
            </div>
        </section>
    `;

    const content = root.querySelector("#residentBillsContent");
    const refreshButton = root.querySelector("#refreshResidentBills");

    let disposed = false;

    async function loadBills() {
        content.innerHTML = `
            <div class="card">
                <p>กำลังโหลดข้อมูลบิลค่าน้ำ...</p>
            </div>
        `;

        try {
            const response = await fetchResidentBills();

            if (disposed) return;

            const bills = unwrapBills(response);

            content.innerHTML = `
                ${renderSummary(bills)}

                <div class="section-heading">
                    <h3>รายการบิลทั้งหมด</h3>
                    <span>${bills.length} รายการ</span>
                </div>

                ${renderBillTable(bills)}
            `;
        } catch (error) {
            if (disposed) return;

            console.error("Load resident bills error:", error);

            content.innerHTML = `
                <div class="card">
                    <div class="empty-state">
                        <h3>ไม่สามารถโหลดข้อมูลบิลได้</h3>
                        <p>
                            กรุณาลองใหม่อีกครั้ง หากยังพบปัญหา
                            โปรดติดต่อเจ้าหน้าที่
                        </p>

                        <button
                            type="button"
                            class="btn btn-primary"
                            id="retryResidentBills"
                        >
                            ลองอีกครั้ง
                        </button>
                    </div>
                </div>
            `;

            content
                .querySelector("#retryResidentBills")
                ?.addEventListener("click", loadBills);
        }
    }

    refreshButton.addEventListener("click", loadBills);

    await loadBills();

    return () => {
        disposed = true;
        refreshButton.removeEventListener("click", loadBills);
    };
}
