// src/modules/resident/residentDashboard.js

import "./residentDashboard.css";
import { navigate } from "../../js/router.js";

// =========================================================
// HELPERS
// =========================================================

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
    const amount = Number(value ?? 0);

    return (Number.isFinite(amount) ? amount : 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatNumber(value) {
    const number = Number(value ?? 0);

    return (Number.isFinite(number) ? number : 0).toLocaleString("th-TH");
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

// แปลงวันที่ของรอบบิลให้เป็นเดือนภาษาไทย
function formatBillingPeriod(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString("th-TH", {
        month: "short",
        year: "numeric",
        timeZone: "UTC"
    });
}

// =========================================================
// BILL STATUS
// =========================================================

function normalizeStatus(status) {
    return String(status || "")
        .trim()
        .toLowerCase()
        .replace(/[\s_-]/g, "");
}

function getStatus(status) {
    const value = normalizeStatus(status);

    if (
        value === "paid" ||
        value === "ชำระแล้ว"
    ) {
        return {
            label: "ชำระแล้ว",
            className: "success",
            icon: "✓",
            payable: false
        };
    }

    if (
        value === "pendingverification" ||
        value === "รอตรวจสอบ"
    ) {
        return {
            label: "รอตรวจสอบ",
            className: "warning",
            icon: "◷",
            payable: false
        };
    }

    if (
        value === "overdue" ||
        value === "เกินกำหนด"
    ) {
        return {
            label: "เกินกำหนด",
            className: "danger",
            icon: "!",
            payable: true
        };
    }

    return {
        label: "ค้างชำระ",
        className: "danger",
        icon: "!",
        payable: true
    };
}

// =========================================================
// SVG ILLUSTRATIONS
// =========================================================

function renderVillageIllustration() {
    return `
        <div class="resident-dashboard-village-art" aria-hidden="true">
            <svg
                viewBox="0 0 440 190"
                xmlns="http://www.w3.org/2000/svg"
                role="presentation"
            >
                <path
                    d="M0 155 Q65 95 130 145 Q205 70 275 140 Q350 70 440 125 V190 H0Z"
                    fill="#D9F0E5"
                />

                <path
                    d="M0 168 Q85 125 160 160 Q255 105 330 157 Q385 120 440 150 V190 H0Z"
                    fill="#BDE8D5"
                />

                <g transform="translate(275 8)">
                    <path
                        d="M40 62 L48 160 M92 62 L84 160"
                        stroke="#83B7E8"
                        stroke-width="8"
                        stroke-linecap="round"
                    />

                    <path
                        d="M45 95 H87 M42 130 H90"
                        stroke="#83B7E8"
                        stroke-width="5"
                        stroke-linecap="round"
                    />

                    <path
                        d="M25 35 Q25 7 65 7 Q105 7 105 35 V65 H25Z"
                        fill="#68A9F2"
                    />

                    <path
                        d="M25 35 H105 V51 H25Z"
                        fill="#D8ECFF"
                    />

                    <path
                        d="M65 19 C65 19 54 36 54 42 A11 11 0 0 0 76 42 C76 36 65 19 65 19Z"
                        fill="#1976E9"
                    />

                    <path
                        d="M19 65 H111"
                        stroke="#438EDB"
                        stroke-width="7"
                        stroke-linecap="round"
                    />
                </g>

                <g transform="translate(65 92)">
                    <path
                        d="M0 48 L45 10 L90 48 V94 H0Z"
                        fill="#FFFFFF"
                    />

                    <path
                        d="M-8 49 L45 2 L98 49"
                        fill="none"
                        stroke="#E99A83"
                        stroke-width="11"
                        stroke-linejoin="round"
                    />

                    <rect x="13" y="54" width="19" height="25" rx="2" fill="#A9D7FA"/>
                    <rect x="55" y="54" width="20" height="40" rx="2" fill="#D8ECFF"/>
                </g>

                <g transform="translate(175 115) scale(.78)">
                    <path
                        d="M0 48 L45 10 L90 48 V94 H0Z"
                        fill="#FFFFFF"
                    />

                    <path
                        d="M-8 49 L45 2 L98 49"
                        fill="none"
                        stroke="#4D9CEB"
                        stroke-width="11"
                        stroke-linejoin="round"
                    />

                    <rect x="13" y="54" width="19" height="25" rx="2" fill="#A9D7FA"/>
                    <rect x="55" y="54" width="20" height="40" rx="2" fill="#D8ECFF"/>
                </g>

                <g fill="#65C69B">
                    <circle cx="55" cy="151" r="17"/>
                    <circle cx="38" cy="159" r="13"/>
                    <circle cx="145" cy="151" r="17"/>
                    <circle cx="162" cy="160" r="13"/>
                    <circle cx="390" cy="139" r="19"/>
                    <circle cx="414" cy="153" r="15"/>
                </g>
            </svg>
        </div>
    `;
}

function renderWaterBillIllustration() {
    return `
        <svg
            class="resident-dashboard-balance__bill-art"
            viewBox="0 0 150 160"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            <path
                d="M35 12 L125 28 L109 139 L96 130 L83 139 L70 130 L57 139 L44 130 L31 139 Z"
                fill="#FFFFFF"
                fill-opacity=".28"
                stroke="#D8ECFF"
                stroke-width="4"
                stroke-linejoin="round"
            />

            <path
                d="M75 48 C75 48 57 72 57 83 A18 18 0 0 0 93 83 C93 72 75 48 75 48Z"
                fill="#D9EEFF"
                stroke="#FFFFFF"
                stroke-width="3"
            />

            <path
                d="M48 104 H94 M45 116 H86"
                stroke="#FFFFFF"
                stroke-width="5"
                stroke-linecap="round"
            />
        </svg>
    `;
}

// =========================================================
// STAT CARD
// =========================================================

function renderStatCard(label, value, description, icon, type) {
    return `
        <article class="resident-dashboard-stat resident-dashboard-stat--${type}">
            <div class="resident-dashboard-stat__icon" aria-hidden="true">
                ${escapeHTML(icon)}
            </div>

            <div class="resident-dashboard-stat__content">
                <div class="resident-dashboard-stat__label">
                    ${escapeHTML(label)}
                </div>

                <div class="resident-dashboard-stat__value">
                    ${formatNumber(value)}
                </div>

                <p class="resident-dashboard-stat__description">
                    ${escapeHTML(description)}
                </p>
            </div>
        </article>
    `;
}

// =========================================================
// RECENT BILL ITEM
// =========================================================

function renderRecentBill(bill) {
    const status = getStatus(
        bill.BillStatus ?? bill.Status ?? bill.status
    );

    const billingMonth = formatBillingPeriod(
        bill.BillingMonth ??
        bill.BillMonth ??
        bill.billingMonth ??
        "-"
    );

    const amount =
        bill.TotalAmount ??
        bill.Amount ??
        bill.totalAmount ??
        bill.amount ??
        0;

    const billId = bill.BillID ?? bill.billId;

    return `
        <article
            class="resident-dashboard-bill"
            data-dashboard-action="bills"
            role="button"
            tabindex="0"
            aria-label="ดูรายการบิลรอบ ${escapeHTML(billingMonth)}"
        >
            <div class="resident-dashboard-bill__main">

                <div class="resident-dashboard-bill__icon" aria-hidden="true">
                    <svg viewBox="0 0 48 48" fill="none">
                        <path
                            d="M12 5 H36 V42 L31 38 L26 42 L21 38 L16 42 L12 38Z"
                            stroke="currentColor"
                            stroke-width="2.5"
                            stroke-linejoin="round"
                        />
                        <path
                            d="M18 15 H30 M18 21 H30 M18 27 H27"
                            stroke="currentColor"
                            stroke-width="2.5"
                            stroke-linecap="round"
                        />
                        <path
                            d="M24 29 C24 29 20 34 20 36 A4 4 0 0 0 28 36 C28 34 24 29 24 29Z"
                            fill="currentColor"
                        />
                    </svg>
                </div>

                <div class="resident-dashboard-bill__info">
                    <div class="resident-dashboard-bill__title">
                        รอบบิล ${escapeHTML(billingMonth)}
                    </div>

                    <div class="resident-dashboard-bill__due">
                        ครบกำหนด ${escapeHTML(formatDate(bill.DueDate ?? bill.dueDate))}
                    </div>

                    <span class="resident-dashboard-status resident-dashboard-status--${status.className}">
                        <span aria-hidden="true">
                            ${escapeHTML(status.icon)}
                        </span>

                        ${escapeHTML(status.label)}
                    </span>
                </div>
            </div>

            <div class="resident-dashboard-bill__amount">
                <span class="resident-dashboard-bill__amount-label">
                    ยอดชำระ
                </span>

                <strong>
                    ฿${formatMoney(amount)}
                </strong>

                <span class="resident-dashboard-bill__chevron" aria-hidden="true">
                    ›
                </span>

                ${
                    status.payable && billId != null
                        ? `
                            <button
                                type="button"
                                class="resident-dashboard-pay-button"
                                data-dashboard-action="pay"
                                data-bill-id="${escapeHTML(billId)}"
                            >
                                ชำระเงิน
                            </button>
                        `
                        : ""
                }
            </div>
        </article>
    `;
}

// =========================================================
// EMPTY BILL STATE
// =========================================================

function renderEmptyBills() {
    return `
        <div class="resident-dashboard-empty">
            <div class="resident-dashboard-empty__icon" aria-hidden="true">
                ▤
            </div>

            <strong>ยังไม่มีรายการบิลค่าน้ำ</strong>

            <p>
                เมื่อมีรายการบิลค่าน้ำ ระบบจะแสดงข้อมูลของคุณที่นี่
            </p>
        </div>
    `;
}

// =========================================================
// DASHBOARD NAVIGATION
// =========================================================

function handleDashboardNavigation(root) {
    root.onclick = (event) => {
        const payButton = event.target.closest(
            '[data-dashboard-action="pay"]'
        );

        if (payButton) {
            event.preventDefault();
            event.stopPropagation();

            const billId = payButton.dataset.billId;

            if (!billId) {
                console.warn("ไม่พบ BillID ของรายการที่ต้องการชำระ");
                return;
            }

            navigate("resident-payment", {
                BillID: billId
            });

            return;
        }

        const billsTarget = event.target.closest(
            '[data-dashboard-action="bills"]'
        );

        if (billsTarget) {
            navigate("resident-bills");
        }
    };

    root.onkeydown = (event) => {
        if (
            event.key !== "Enter" &&
            event.key !== " "
        ) {
            return;
        }

        const billTarget = event.target.closest(
            '.resident-dashboard-bill[data-dashboard-action="bills"]'
        );

        if (!billTarget) return;

        if (event.target.closest("button")) return;

        event.preventDefault();

        navigate("resident-bills");
    };
}

// =========================================================
// RESIDENT DASHBOARD
// =========================================================

export function renderResidentDashboard(root, response) {
    if (!root) return;

    // รองรับข้อมูลจาก API ที่อาจห่อด้วย data
    const payload = response?.data ?? response ?? {};

    // Backend ส่งข้อมูลสรุปไว้ใน summary
    const summary = payload.summary ?? payload;

    // รองรับชื่อฟิลด์หลายรูปแบบ
    const readNumber = (...keys) => {
        for (const key of keys) {
            const value = summary?.[key];

            if (value !== undefined && value !== null) {
                const number = Number(value);

                return Number.isFinite(number) ? number : 0;
            }
        }

        return 0;
    };

    const totalBills = readNumber(
        "TotalBills",
        "totalBills",
        "total_bills",
        "total"
    );

    const unpaidBills = readNumber(
        "UnpaidBills",
        "unpaidBills",
        "unpaid_bills",
        "unpaid"
    );

    const pendingBills = readNumber(
        "PendingBills",
        "pendingBills",
        "pending_bills",
        "pendingVerification",
        "PendingVerification"
    );

    const paidBills = readNumber(
        "PaidBills",
        "paidBills",
        "paid_bills",
        "paid"
    );

    const outstandingAmount = readNumber(
        "OutstandingAmount",
        "outstandingAmount",
        "outstanding_amount",
        "totalOutstanding",
        "TotalOutstanding"
    );

    // รองรับ recentBills ทั้งแบบ camelCase และ snake_case
    const recentBills = Array.isArray(payload.recentBills)
        ? payload.recentBills
        : Array.isArray(payload.recent_bills)
            ? payload.recent_bills
            : [];

    const latestBills = recentBills.slice(0, 3);

    // แสดงข้อมูลที่ได้รับจาก Backend ใน Console สำหรับตรวจสอบ
    console.log("Resident Dashboard API Response:", response);
    console.log("Resident Dashboard Summary:", summary);

    root.innerHTML = `
        <div class="resident-dashboard-page">

            <!-- Village Introduction -->
            <section class="resident-dashboard-village">
                <div class="resident-dashboard-village__content">

                    <div class="resident-dashboard-village__logo" aria-hidden="true">
                        <svg viewBox="0 0 64 64" fill="none">
                            <path
                                d="M32 8 C32 8 15 30 15 40 A17 17 0 0 0 49 40 C49 30 32 8 32 8Z"
                                fill="url(#waterGradient)"
                            />

                            <path
                                d="M24 39 C24 33 28 27 32 22"
                                stroke="#FFFFFF"
                                stroke-width="3"
                                stroke-linecap="round"
                            />

                            <defs>
                                <linearGradient id="waterGradient" x1="15" y1="8" x2="49" y2="57">
                                    <stop stop-color="#55B8FF"/>
                                    <stop offset="1" stop-color="#0870E8"/>
                                </linearGradient>
                            </defs>
                        </svg>
                    </div>

                    <div class="resident-dashboard-village__text">
                        <h3>ระบบจัดการค่าน้ำหมู่บ้านโสกเดื่อ</h3>
                        <p>ตรวจสอบบิลค่าน้ำและข้อมูลการชำระเงินของคุณได้ที่นี่</p>
                    </div>

                </div>

                ${renderVillageIllustration()}
            </section>

            <!-- Outstanding Balance -->
            <section
                class="resident-dashboard-balance"
                data-dashboard-action="bills"
                role="button"
                tabindex="0"
                aria-label="ดูรายการบิลค่าน้ำ"
            >

                <div class="resident-dashboard-balance__content">

                    <div class="resident-dashboard-balance__eyebrow">
                        ยอดค้างชำระทั้งหมด
                    </div>

                    <div class="resident-dashboard-balance__amount">
                        <span class="resident-dashboard-balance__currency">฿</span>
                        <strong>${formatMoney(outstandingAmount)}</strong>
                    </div>

                    <p class="resident-dashboard-balance__description">
                        ยอดรวมจากบิลค่าน้ำที่ยังต้องชำระ
                    </p>

                </div>

                <div class="resident-dashboard-balance__decoration">
                    ${renderWaterBillIllustration()}
                </div>

                <div class="resident-dashboard-balance__footer">

                    <div class="resident-dashboard-balance__bill-count">
                        <span class="resident-dashboard-balance__dot"></span>

                        <span>
                            มีบิลค้างชำระ ${formatNumber(unpaidBills)} รายการ
                        </span>
                    </div>

                    <span class="resident-dashboard-balance__arrow" aria-hidden="true">
                        →
                    </span>

                </div>
            </section>

            <!-- Bill Summary -->
            <section class="resident-dashboard-section">

                <div class="resident-dashboard-section__heading">

                    <div>
                        <h3>สรุปสถานะบิล</h3>
                        <p>ภาพรวมรายการบิลค่าน้ำของคุณ</p>
                    </div>

                    <span class="resident-dashboard-section__total">
                        ทั้งหมด ${formatNumber(totalBills)} บิล
                    </span>

                </div>

                <div class="resident-dashboard-stats">

                    ${renderStatCard(
                        "บิลทั้งหมด",
                        totalBills,
                        "จำนวนบิลทั้งหมด",
                        "▤",
                        "total"
                    )}

                    ${renderStatCard(
                        "ค้างชำระ",
                        unpaidBills,
                        "บิลที่ยังไม่ได้ชำระ",
                        "!",
                        "unpaid"
                    )}

                    ${renderStatCard(
                        "รอตรวจสอบ",
                        pendingBills,
                        "รอเจ้าหน้าที่ตรวจสอบ",
                        "◷",
                        "pending"
                    )}

                    ${renderStatCard(
                        "ชำระแล้ว",
                        paidBills,
                        "บิลที่ชำระเรียบร้อย",
                        "✓",
                        "paid"
                    )}

                </div>
            </section>

            <!-- Recent Bills -->
            <section class="resident-dashboard-section resident-dashboard-recent">

                <div class="resident-dashboard-section__heading">

                    <div>
                        <h3>บิลค่าน้ำล่าสุด</h3>
                        <p>รายการบิลที่เกิดขึ้นล่าสุด</p>
                    </div>

                    <button
                        type="button"
                        class="resident-dashboard-see-all"
                        data-dashboard-action="bills"
                    >
                        ดูทั้งหมด
                        <span aria-hidden="true">›</span>
                    </button>

                </div>

                <div class="resident-dashboard-bills">
                    ${
                        latestBills.length > 0
                            ? latestBills.map(renderRecentBill).join("")
                            : renderEmptyBills()
                    }
                </div>

            </section>

        </div>
    `;

    handleDashboardNavigation(root);
}