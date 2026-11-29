
// src/modules/resident/residentBills.js

import { fetchResidentBills } from "../../api/residentApi.js";
import { navigate } from "../../js/router.js";

// ========================================
// HELPERS
// ========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatCurrency(value) {
    const amount = Number(value ?? 0);

    return (Number.isFinite(amount) ? amount : 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return String(value);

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
    ).trim().toLowerCase().replace(/[\s-]/g, "_");

    if (
        status.includes("pendingverification") ||
        status.includes("pending_verification") ||
        status.includes("pending") ||
        status.includes("รอตรวจสอบ")
    ) {
        return {
            type: "pending",
            label: "รอตรวจสอบ",
            className: "badge-warning",
            icon: "◷"
        };
    }

    if (
        status.includes("overdue") ||
        status.includes("ค้างชำระ") ||
        status.includes("เกินกำหนด")
    ) {
        return {
            type: "overdue",
            label: "เกินกำหนด",
            className: "badge-danger",
            icon: "!"
        };
    }

    if (
        status.includes("unpaid") ||
        status.includes("รอชำระ")
    ) {
        return {
            type: "unpaid",
            label: "รอชำระ",
            className: "badge-warning",
            icon: "◷"
        };
    }

    if (
        status.includes("paid") ||
        status.includes("ชำระแล้ว")
    ) {
        return {
            type: "paid",
            label: "ชำระแล้ว",
            className: "badge-success",
            icon: "✓"
        };
    }

    return {
        type: "unpaid",
        label: "รอชำระ",
        className: "badge-warning",
        icon: "◷"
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

// ========================================
// STYLES
// ========================================

function renderStyles() {
    return `
        <style>
            .resident-bills-page {
                width: 100%;
            }

            .resident-bills-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 14px;
                flex-wrap: wrap;
                margin-bottom: 22px;
            }

            .resident-bills-description {
                margin: 0;
                color: var(--muted, #64748b);
                font-size: 0.9rem;
                line-height: 1.6;
            }

            .resident-bills-list-heading {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                margin-bottom: 14px;
            }

            .resident-bills-list-heading h3 {
                margin: 0;
                font-size: 1.05rem;
                font-weight: 700;
                color: var(--text, #172b4d);
            }

            .resident-bills-count {
                color: var(--muted, #64748b);
                font-size: 0.85rem;
                white-space: nowrap;
            }

            .resident-bill-list {
                display: grid;
                gap: 12px;
            }

            .resident-bill-card {
                padding: 18px;
                border-radius: 16px;
                margin-bottom: 0;
                background: var(--surface, #fff);
                border: 1px solid var(--border, #e5e7eb);
                transition: border-color 0.2s, background 0.2s;
            }

            /* กรอบสีส้มเฉพาะบิลที่รอตรวจสอบ */
            .resident-bill-card--pending {
                border: 1.5px solid #ffbd78;
                background: #fffaf3;
            }

            .resident-bill-card-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 12px;
                flex-wrap: wrap;
                margin-bottom: 16px;
            }

            .resident-bill-card-identity {
                display: flex;
                align-items: center;
                gap: 11px;
                min-width: 0;
            }

            .resident-bill-icon {
                width: 42px;
                height: 42px;
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 12px;
                background: var(--primary-light, #eff6ff);
                color: var(--primary, #2563eb);
                font-size: 1.2rem;
            }

            .resident-bill-reference-label {
                font-size: 0.75rem;
                color: var(--muted, #64748b);
                margin-bottom: 4px;
            }

            .resident-bill-reference {
                font-weight: 700;
                overflow-wrap: anywhere;
                color: var(--text, #172b4d);
            }

            .resident-bill-details {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 16px 14px;
                padding: 16px 0;
                border-top: 1px solid var(--border, #e5e7eb);
                border-bottom: 1px solid var(--border, #e5e7eb);
            }

            .resident-bill-detail-label {
                font-size: 0.78rem;
                color: var(--muted, #64748b);
                margin-bottom: 5px;
            }

            .resident-bill-detail-value {
                font-size: 0.9rem;
                font-weight: 600;
                overflow-wrap: anywhere;
                color: var(--text, #172b4d);
            }

            .resident-bill-amount {
                font-size: 1.05rem;
                font-weight: 800;
                color: var(--primary, #2563eb);
            }

            .resident-bill-card-footer {
                display: flex;
                justify-content: flex-end;
                padding-top: 14px;
            }

            .resident-bill-pay-button {
                min-height: 40px;
                padding: 9px 18px;
                border: none;
                border-radius: 10px;
                background: var(--primary, #2563eb);
                color: #fff;
                font-size: 0.88rem;
                font-weight: 700;
                cursor: pointer;
                transition: opacity 0.2s, transform 0.2s;
            }

            .resident-bill-pay-button:hover {
                opacity: 0.9;
                transform: translateY(-1px);
            }

            .resident-bill-pay-button:focus-visible {
                outline: 3px solid rgba(37, 99, 235, 0.3);
                outline-offset: 2px;
            }

            .resident-bills-empty {
                padding: 34px 20px;
                text-align: center;
                border-radius: 16px;
            }

            .resident-bills-empty-icon {
                width: 52px;
                height: 52px;
                margin: 0 auto 14px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 15px;
                background: var(--primary-light, #eff6ff);
                color: var(--primary, #2563eb);
                font-size: 1.5rem;
            }

            .resident-bills-empty h3 {
                margin: 0 0 8px;
                font-size: 1rem;
            }

            .resident-bills-empty p {
                margin: 0;
                color: var(--muted, #64748b);
                font-size: 0.88rem;
                line-height: 1.6;
            }

            @media (max-width: 480px) {
                .resident-bill-card {
                    padding: 15px;
                }

                .resident-bill-details {
                    gap: 14px 10px;
                }

                .resident-bill-pay-button {
                    width: 100%;
                }

                .resident-bill-card-footer {
                    justify-content: stretch;
                }
            }
        </style>
    `;
}

// ========================================
// RENDER BILL CARD
// ========================================

function renderBillCard(bill) {
    const status = getBillStatus(bill);

    const billId = bill.BillID ?? bill.billId ?? null;

    const displayBillId =
        bill.BillID ??
        bill.billId ??
        bill.ReferenceNo ??
        "-";

    const billMonth = getBillMonth(bill);

    const usageUnit =
        bill.UsageUnit ??
        bill.usageUnit ??
        "-";

    const amount = getBillAmount(bill);

    const dueDate = formatDate(
        bill.DueDate ?? bill.dueDate
    );

    const canPay =
        (status.type === "unpaid" || status.type === "overdue") &&
        billId !== null &&
        billId !== "";

    const paymentButton = canPay
        ? `
            <div class="resident-bill-card-footer">
                <button
                    type="button"
                    class="resident-bill-pay-button"
                    data-pay-bill-id="${escapeHTML(billId)}"
                >
                    ชำระเงิน
                </button>
            </div>
        `
        : "";

    // เพิ่ม class สีส้มเฉพาะบิลรอตรวจสอบ
    const pendingClass = status.type === "pending"
        ? "resident-bill-card--pending"
        : "";

    return `
        <article class="card resident-bill-card ${pendingClass}">
            <div class="resident-bill-card-header">
                <div class="resident-bill-card-identity">
                    <div class="resident-bill-icon" aria-hidden="true">
                        ▤
                    </div>

                    <div style="min-width: 0;">
                        <div class="resident-bill-reference-label">
                            เลขที่บิล
                        </div>

                        <div class="resident-bill-reference">
                            ${escapeHTML(displayBillId)}
                        </div>
                    </div>
                </div>

                <span class="badge ${status.className}">
                    ${escapeHTML(status.icon)}
                    ${escapeHTML(status.label)}
                </span>
            </div>

            <div class="resident-bill-details">
                <div>
                    <div class="resident-bill-detail-label">
                        ประจำเดือน
                    </div>

                    <div class="resident-bill-detail-value">
                        ${escapeHTML(billMonth)}
                    </div>
                </div>

                <div>
                    <div class="resident-bill-detail-label">
                        ปริมาณการใช้น้ำ
                    </div>

                    <div class="resident-bill-detail-value">
                        ${escapeHTML(usageUnit)} หน่วย
                    </div>
                </div>

                <div>
                    <div class="resident-bill-detail-label">
                        วันครบกำหนด
                    </div>

                    <div class="resident-bill-detail-value">
                        ${escapeHTML(dueDate)}
                    </div>
                </div>

                <div>
                    <div class="resident-bill-detail-label">
                        ยอดชำระ
                    </div>

                    <div class="resident-bill-amount">
                        ฿${formatCurrency(amount)}
                    </div>
                </div>
            </div>

            ${paymentButton}
        </article>
    `;
}

// ========================================
// RENDER BILL LIST
// ========================================

function renderBillList(bills) {
    if (!Array.isArray(bills) || bills.length === 0) {
        return `
            <div class="card resident-bills-empty">
                <div class="resident-bills-empty-icon" aria-hidden="true">
                    ▤
                </div>

                <h3>ยังไม่มีรายการบิลค่าน้ำ</h3>

                <p>
                    เมื่อมีการออกใบแจ้งค่าน้ำ
                    รายการจะแสดงที่หน้านี้
                </p>
            </div>
        `;
    }

    return `
        <div class="resident-bill-list">
            ${bills.map(renderBillCard).join("")}
        </div>
    `;
}

// ========================================
// UNWRAP API RESPONSE
// ========================================

function unwrapBills(response) {
    const data = response?.data ?? response;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.bills)) return data.bills;
    if (Array.isArray(data?.items)) return data.items;

    return [];
}

// ========================================
// MOUNT MODULE
// ========================================

export async function mountResidentBillsModule(root) {
    if (!root) return;

    let disposed = false;

    root.innerHTML = `
        ${renderStyles()}

        <section class="page-section resident-bills-page">
            <div class="resident-bills-header">
                <p class="resident-bills-description">
                    ตรวจสอบรายการใบแจ้งค่าน้ำและยอดที่ต้องชำระ
                </p>

                <button
                    type="button"
                    class="btn btn-secondary"
                    id="refreshResidentBills"
                >
                    ↻ รีเฟรชข้อมูล
                </button>
            </div>

            <div id="residentBillsContent">
                <div class="card" style="
                    padding: 30px 20px;
                    border-radius: 16px;
                    text-align: center;
                ">
                    <div class="loading-row" style="
                        display: flex;
                        justify-content: center;
                        margin-bottom: 12px;
                    ">
                        <div class="spinner"></div>
                    </div>

                    <p style="
                        margin: 0;
                        color: var(--muted);
                        font-size: 0.88rem;
                    ">
                        กำลังโหลดข้อมูลบิลค่าน้ำ...
                    </p>
                </div>
            </div>
        </section>
    `;

    const content = root.querySelector("#residentBillsContent");
    const refreshButton = root.querySelector("#refreshResidentBills");

    // ========================================
    // LOAD BILLS
    // ========================================

    async function loadBills() {
        if (disposed || !content) return;

        content.innerHTML = `
            <div class="card" style="
                padding: 30px 20px;
                border-radius: 16px;
                text-align: center;
            ">
                <div class="loading-row" style="
                    display: flex;
                    justify-content: center;
                    margin-bottom: 12px;
                ">
                    <div class="spinner"></div>
                </div>

                <p style="
                    margin: 0;
                    color: var(--muted);
                    font-size: 0.88rem;
                ">
                    กำลังโหลดข้อมูลบิลค่าน้ำ...
                </p>
            </div>
        `;

        try {
            const response = await fetchResidentBills();

            if (disposed) return;

            const bills = unwrapBills(response);

            // แสดงรายการบิลทั้งหมดในลำดับเดิม
            // บิลรอตรวจสอบจะได้รับกรอบสีส้มจาก renderBillCard()
            content.innerHTML = `
                <div class="resident-bills-list-heading">
                    <h3>รายการบิลทั้งหมด</h3>

                    <span class="resident-bills-count">
                        ${bills.length} รายการ
                    </span>
                </div>

                ${renderBillList(bills)}
            `;

        } catch (error) {
            if (disposed) return;

            console.error("Load resident bills error:", error);

            content.innerHTML = `
                <div class="card resident-bills-empty">
                    <div aria-hidden="true" style="
                        width: 48px;
                        height: 48px;
                        margin: 0 auto 14px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        border-radius: 50%;
                        background: var(--danger-bg, #fef2f2);
                        color: var(--danger, #dc2626);
                        font-size: 1.4rem;
                        font-weight: 700;
                    ">
                        !
                    </div>

                    <h3>ไม่สามารถโหลดข้อมูลบิลได้</h3>

                    <p style="margin-bottom: 16px;">
                        กรุณาตรวจสอบการเชื่อมต่อ
                        แล้วลองใหม่อีกครั้ง
                    </p>

                    <button
                        type="button"
                        class="btn btn-primary"
                        id="retryResidentBills"
                    >
                        ลองอีกครั้ง
                    </button>
                </div>
            `;

            content
                .querySelector("#retryResidentBills")
                ?.addEventListener("click", loadBills);
        }
    }

    // ========================================
    // EVENTS
    // ========================================

    function handleRefresh() {
        loadBills();
    }

    function handleBillPayment(event) {
        const button = event.target.closest("[data-pay-bill-id]");

        if (!button || !content.contains(button)) return;

        const billId = button.dataset.payBillId;

        if (!billId) return;

        navigate("resident-payment", {
            BillID: billId
        });
    }

    refreshButton?.addEventListener("click", handleRefresh);
    content?.addEventListener("click", handleBillPayment);

    await loadBills();

    // ========================================
    // CLEANUP
    // ========================================

    return () => {
        disposed = true;

        refreshButton?.removeEventListener("click", handleRefresh);
        content?.removeEventListener("click", handleBillPayment);
    };
}
