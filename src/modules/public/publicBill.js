
import { fetchPublicBillDetail } from "../../api/residentApi.js";

let publicBillRequestId = 0;

// ========================================
// HELPERS
// ========================================

function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]
    );
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("th-TH", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function formatMonth(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("th-TH", {
        month: "long",
        year: "numeric"
    });
}

function formatMoney(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "0.00";

    return amount.toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// ========================================
// BILL STATUS
// ========================================

function getStatusInfo(status) {
    const normalized = String(status || "")
        .trim()
        .toLowerCase()
        .replace(/[\s_-]/g, "");

    const statusMap = {
        unpaid: {
            label: "ยังไม่ชำระเงิน",
            className: "public-bill-status-unpaid"
        },

        paid: {
            label: "ชำระเงินแล้ว",
            className: "public-bill-status-paid"
        },

        pending: {
            label: "รอตรวจสอบ",
            className: "public-bill-status-pending"
        },

        pendingverification: {
            label: "รอตรวจสอบการชำระเงิน",
            className: "public-bill-status-pending"
        },

        overdue: {
            label: "เกินกำหนดชำระ",
            className: "public-bill-status-overdue"
        },

        cancelled: {
            label: "ยกเลิกใบแจ้งหนี้",
            className: "public-bill-status-default"
        },

        canceled: {
            label: "ยกเลิกใบแจ้งหนี้",
            className: "public-bill-status-default"
        },

        rejected: {
            label: "หลักฐานการชำระเงินไม่ผ่านการตรวจสอบ",
            className: "public-bill-status-overdue"
        }
    };

    return statusMap[normalized] || {
        label: "ไม่ทราบสถานะ",
        className: "public-bill-status-default"
    };
}

// ========================================
// STYLE
// ========================================

function addPublicBillStyles() {
    if (document.getElementById("publicBillStyles")) return;

    const style = document.createElement("style");
    style.id = "publicBillStyles";

    style.textContent = `
        .public-bill-page {
            max-width: 650px;
            margin: 0 auto;
            padding: 20px 12px 40px;
            color: #0f172a;
        }

        .public-bill-header {
            text-align: center;
            margin-bottom: 22px;
        }

        .public-bill-logo {
            width: 62px;
            height: 62px;
            margin: 0 auto 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 18px;
            background: #eff6ff;
            font-size: 30px;
        }

        .public-bill-header h2 {
            margin: 0 0 6px;
            font-size: 23px;
            font-weight: 700;
        }

        .public-bill-header p {
            margin: 0;
            color: #64748b;
            font-size: 13px;
        }

        .public-bill-card {
            padding: 22px;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            box-shadow: 0 3px 12px rgba(15, 23, 42, 0.05);
        }

        .public-bill-top {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 12px;
            padding-bottom: 18px;
            border-bottom: 1px dashed #cbd5e1;
        }

        .public-bill-reference-label {
            color: #64748b;
            font-size: 12px;
            margin-bottom: 5px;
        }

        .public-bill-reference {
            font-size: 15px;
            font-weight: 700;
            overflow-wrap: anywhere;
        }

        .public-bill-status {
            display: inline-block;
            padding: 7px 11px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 700;
            white-space: normal;
            text-align: center;
        }

        .public-bill-status-paid {
            color: #166534;
            background: #dcfce7;
        }

        .public-bill-status-unpaid {
            color: #92400e;
            background: #fef3c7;
        }

        .public-bill-status-pending {
            color: #1d4ed8;
            background: #dbeafe;
        }

        .public-bill-status-overdue {
            color: #991b1b;
            background: #fee2e2;
        }

        .public-bill-status-default {
            color: #475569;
            background: #f1f5f9;
        }

        .public-bill-section {
            padding: 18px 0;
            border-bottom: 1px solid #f1f5f9;
        }

        .public-bill-section h3 {
            margin: 0 0 12px;
            font-size: 15px;
            font-weight: 700;
        }

        .public-bill-row {
            display: flex;
            justify-content: space-between;
            gap: 16px;
            padding: 7px 0;
            font-size: 13px;
        }

        .public-bill-row span:first-child {
            color: #64748b;
        }

        .public-bill-row span:last-child {
            text-align: right;
            font-weight: 600;
            overflow-wrap: anywhere;
        }

        .public-bill-amount {
            padding-top: 20px;
            text-align: center;
        }

        .public-bill-amount-label {
            color: #64748b;
            font-size: 13px;
        }

        .public-bill-amount-value {
            margin-top: 6px;
            color: #2563eb;
            font-size: 34px;
            font-weight: 800;
        }

        .public-bill-amount-unit {
            color: #64748b;
            font-size: 13px;
        }

        .public-bill-footer {
            margin-top: 18px;
            text-align: center;
            color: #94a3b8;
            font-size: 12px;
            line-height: 1.7;
        }

        .public-bill-loading,
        .public-bill-error {
            padding: 40px 20px;
            text-align: center;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
            color: #64748b;
        }

        .public-bill-error h3 {
            color: #991b1b;
            margin: 0 0 8px;
        }

        .public-bill-retry {
            margin-top: 16px;
            padding: 11px 20px;
            border: 0;
            border-radius: 9px;
            color: #ffffff;
            background: #2563eb;
            font-weight: 600;
            cursor: pointer;
        }

        @media (max-width: 480px) {
            .public-bill-card {
                padding: 16px;
            }

            .public-bill-top {
                flex-direction: column;
            }

            .public-bill-amount-value {
                font-size: 30px;
            }
        }
    `;

    document.head.appendChild(style);
}

// ========================================
// LOADING
// ========================================

function renderLoading(container) {
    container.innerHTML = `
        <div class="public-bill-page">
            <div class="public-bill-loading">
                <div style="font-size:30px;margin-bottom:12px;">⏳</div>
                กำลังโหลดรายละเอียดใบแจ้งค่าน้ำ...
            </div>
        </div>
    `;
}

// ========================================
// ERROR
// ========================================

function renderError(container, message, onRetry) {
    container.innerHTML = `
        <div class="public-bill-page">
            <div class="public-bill-error">
                <div style="font-size:32px;margin-bottom:12px;">⚠️</div>

                <h3>ไม่สามารถเปิดใบแจ้งค่าน้ำได้</h3>

                <p>${escapeHTML(message)}</p>

                <button
                    type="button"
                    class="public-bill-retry"
                    id="retryPublicBill"
                >
                    ลองอีกครั้ง
                </button>
            </div>
        </div>
    `;

    container
        .querySelector("#retryPublicBill")
        ?.addEventListener("click", onRetry);
}

// ========================================
// RENDER BILL
// ========================================

function renderBill(container, bill) {
    const status = getStatusInfo(bill.Status);

    container.innerHTML = `
        <div class="public-bill-page">

            <header class="public-bill-header">
                <div class="public-bill-logo">💧</div>

                <h2>ใบแจ้งค่าน้ำประปา</h2>

                <p>ระบบบริหารจัดการประปาหมู่บ้านโสกเดื่อ</p>
            </header>

            <section class="public-bill-card">

                <div class="public-bill-top">
                    <div>
                        <div class="public-bill-reference-label">
                            เลขที่ใบแจ้งหนี้
                        </div>

                        <div class="public-bill-reference">
                            ${escapeHTML(bill.ReferenceNo || "-")}
                        </div>
                    </div>

                    <span class="public-bill-status ${status.className}">
                        ${escapeHTML(status.label)}
                    </span>
                </div>

                <div class="public-bill-section">
                    <h3>ข้อมูลผู้ใช้น้ำ</h3>

                    <div class="public-bill-row">
                        <span>รหัสลูกบ้าน</span>
                        <span>${escapeHTML(bill.CustomerCode || "-")}</span>
                    </div>

                    <div class="public-bill-row">
                        <span>ชื่อผู้ใช้น้ำ</span>
                        <span>${escapeHTML(bill.CustomerName || "-")}</span>
                    </div>

                    <div class="public-bill-row">
                        <span>บ้านเลขที่</span>
                        <span>${escapeHTML(bill.HouseNo || "-")}</span>
                    </div>
                </div>

                <div class="public-bill-section">
                    <h3>รายละเอียดการใช้น้ำ</h3>

                    <div class="public-bill-row">
                        <span>ประจำเดือน</span>
                        <span>${escapeHTML(formatMonth(bill.BillingMonth))}</span>
                    </div>

                    <div class="public-bill-row">
                        <span>เลขมาตรครั้งก่อน</span>
                        <span>${escapeHTML(bill.PreviousReading ?? "-")}</span>
                    </div>

                    <div class="public-bill-row">
                        <span>เลขมาตรครั้งปัจจุบัน</span>
                        <span>${escapeHTML(bill.CurrentReading ?? "-")}</span>
                    </div>

                    <div class="public-bill-row">
                        <span>ปริมาณน้ำที่ใช้</span>
                        <span>${escapeHTML(bill.UsageUnit ?? 0)} หน่วย</span>
                    </div>
                </div>

                <div class="public-bill-section">
                    <h3>กำหนดชำระเงิน</h3>

                    <div class="public-bill-row">
                        <span>วันที่ออกใบแจ้งหนี้</span>
                        <span>${escapeHTML(formatDate(bill.IssueDate))}</span>
                    </div>

                    <div class="public-bill-row">
                        <span>วันครบกำหนดชำระ</span>
                        <span>${escapeHTML(formatDate(bill.DueDate))}</span>
                    </div>
                </div>

                <div class="public-bill-amount">
                    <div class="public-bill-amount-label">
                        ยอดเงินที่ต้องชำระ
                    </div>

                    <div class="public-bill-amount-value">
                        ${formatMoney(bill.Amount)}
                    </div>

                    <div class="public-bill-amount-unit">
                        บาท
                    </div>
                </div>

            </section>

            <div class="public-bill-footer">
                เอกสารนี้เป็นใบแจ้งรายละเอียดค่าน้ำประปา<br>
                หากมีข้อสงสัย กรุณาติดต่อผู้ดูแลระบบประปาหมู่บ้าน
            </div>

        </div>
    `;
}

// ========================================
// LOAD PUBLIC BILL
// ========================================

async function loadPublicBill(container, token, requestId) {
    renderLoading(container);

    try {
        const result = await fetchPublicBillDetail(token);

        if (requestId !== publicBillRequestId) return;
        if (!container.isConnected) return;

        const bill = result?.data;

        if (!result?.success || !bill) {
            throw new Error(
                result?.message || "ไม่พบข้อมูลใบแจ้งค่าน้ำ"
            );
        }

        renderBill(container, bill);

    } catch (error) {
        if (requestId !== publicBillRequestId) return;
        if (!container.isConnected) return;

        console.error("Load public bill error:", error);

        renderError(
            container,
            error.message || "ไม่สามารถโหลดข้อมูลใบแจ้งค่าน้ำได้",
            () => loadPublicBill(container, token, requestId)
        );
    }
}

// ========================================
// MOUNT MODULE
// ========================================

export async function mountPublicBillModule(container, publicToken) {
    if (!container) {
        console.error("Public bill container not found");
        return;
    }

    const requestId = ++publicBillRequestId;

    addPublicBillStyles();

    if (
        typeof publicToken !== "string" ||
        !/^[a-f0-9]{64}$/i.test(publicToken)
    ) {
        renderError(
            container,
            "ลิงก์ใบแจ้งค่าน้ำไม่ถูกต้อง กรุณาสแกน QR Code ใหม่อีกครั้ง",
            () => {
                window.location.reload();
            }
        );

        return () => {
            if (requestId === publicBillRequestId) {
                publicBillRequestId++;
            }
        };
    }

    await loadPublicBill(container, publicToken, requestId);

    return () => {
        if (requestId === publicBillRequestId) {
            publicBillRequestId++;
        }
    };
}
