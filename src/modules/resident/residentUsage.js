
import { API_BASE_URL } from "../../api/config.js";

const TOKEN_KEY = "smart-village-auth-token";
const TEST_YEAR = 2026;
const TEST_MONTH = 10;

let usageRequestId = 0;
let activeImageModal = null;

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

function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

function formatNumber(value) {
    if (value === null || value === undefined || value === "") {
        return "-";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) return "-";

    return number.toLocaleString("th-TH", {
        maximumFractionDigits: 3
    });
}

function parseLocalDate(value) {
    if (!value) return null;

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }

    const text = String(value);

    const match = text.match(
        /^(\d{4})-(\d{2})-(\d{2})$/
    );

    if (match) {
        const [, year, month, day] = match;

        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        );
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
}

function getReadingMonthParts(value) {
    if (!value) return null;

    const text = String(value).trim();

    // กรณีเป็นวันที่อย่างเดียว เช่น 2026-10-01
    const dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (dateOnly) {
        const year = Number(dateOnly[1]);
        const month = Number(dateOnly[2]);

        if (year > 0 && month >= 1 && month <= 12) {
            return { year, month };
        }
    }

    // กรณีเป็น ISO timestamp ให้แปลงเป็นเวลาเครื่องผู้ใช้
    // ประเทศไทยใช้ UTC+7
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return {
        year: date.getFullYear(),
        month: date.getMonth() + 1
    };
}

function formatMonth(value) {
    const parts = getReadingMonthParts(value);

    if (!parts) return "-";

    const date = new Date(parts.year, parts.month - 1, 15);

    return date.toLocaleDateString("th-TH", {
        month: "long",
        year: "numeric"
    });
}

function formatDate(value) {
    const date = parseLocalDate(value);

    if (!date) return "-";

    return date.toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

// ตรวจข้อมูลทดสอบทั่วไป ใช้สำหรับการคำนวณสรุปเท่านั้น
function isTestData(item) {
    if (
        item?.IsTestData === true ||
        item?.IsTestData === 1 ||
        item?.IsTestData === "1"
    ) {
        return true;
    }

    return isOctoberTestMonth(item);
}

// ใช้ ReadingMonth เป็นเงื่อนไขเดียวในการไฮไลต์ตุลาคม 2569
function isOctoberTestMonth(item) {
    const parts = getReadingMonthParts(item?.ReadingMonth);

    return Boolean(
        parts &&
        parts.year === TEST_YEAR &&
        parts.month === TEST_MONTH
    );
}

function showErrorMessage(message) {
    alert(message || "เกิดข้อผิดพลาด กรุณาลองใหม่");
}

// ========================================
// STYLE
// ========================================

function addUsageStyles() {
    if (document.getElementById("residentUsageStyles")) {
        return;
    }

    const style = document.createElement("style");

    style.id = "residentUsageStyles";

    style.textContent = `
        .resident-usage-page {
            max-width: 1100px;
            margin: 0 auto;
            padding: 8px 0 32px;
        }

        .resident-usage-header {
            margin-bottom: 22px;
        }

        .resident-usage-header p {
            margin: 0;
            color: #64748b;
            font-size: 14px;
        }

        .usage-summary-card {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            padding: 20px;
            margin-bottom: 20px;
            border-radius: 16px;
            background: #eff6ff;
            border: 1px solid #dbeafe;
        }

        .usage-chart-card {
            padding: 20px;
            margin-bottom: 20px;
            border: 1px solid #dbeafe;
            border-radius: 16px;
            background: linear-gradient(145deg, #ffffff, #f0f6ff);
        }

        .usage-chart-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 12px;
            margin-bottom: 16px;
        }

        .usage-chart-title {
            color: #334155;
            font-size: 15px;
            font-weight: 600;
        }

        .usage-chart-latest {
            color: #2563eb;
            font-size: 27px;
            font-weight: 800;
        }

        .usage-chart-unit {
            color: #64748b;
            font-size: 12px;
        }

        .usage-chart-scroll {
            width: 100%;
            overflow-x: auto;
            overflow-y: hidden;
        }

        .usage-chart-svg {
            display: block;
            width: 100%;
            min-width: 340px;
            height: 220px;
        }

        .usage-chart-empty {
            padding: 35px 10px;
            text-align: center;
            color: #94a3b8;
            font-size: 13px;
        }

        .usage-chart-legend {
            margin-top: 12px;
            color: #64748b;
            font-size: 12px;
        }

        .usage-summary-label {
            color: #475569;
            font-size: 14px;
        }

        .usage-summary-value {
            margin-top: 6px;
            color: #1d4ed8;
            font-size: 30px;
            font-weight: 700;
        }

        .usage-summary-unit {
            color: #64748b;
            font-size: 13px;
        }

        .usage-list {
            display: grid;
            gap: 14px;
        }

        .usage-card {
            padding: 18px;
            background: #fff;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
            box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        }

        .usage-card.test-data {
            border-color: #fdba74;
            background: #fffdf8;
        }

        .usage-card-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 10px;
            margin-bottom: 16px;
        }

        .usage-month {
            font-size: 17px;
            font-weight: 700;
            color: #0f172a;
        }

        .usage-badges {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 7px;
        }

        .usage-confirmed {
            padding: 5px 10px;
            color: #166534;
            background: #dcfce7;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
        }

        .usage-test-badge {
            padding: 5px 10px;
            color: #9a3412;
            background: #ffedd5;
            border: 1px solid #fed7aa;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 700;
        }

        .usage-test-notice {
            display: flex;
            align-items: flex-start;
            gap: 9px;
            padding: 12px 14px;
            margin-bottom: 15px;
            color: #9a3412;
            background: #fff7ed;
            border: 1px solid #fed7aa;
            border-radius: 10px;
            font-size: 13px;
            line-height: 1.6;
        }

        .usage-reading-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 10px;
        }

        .usage-reading-item {
            padding: 12px;
            background: #f8fafc;
            border-radius: 10px;
        }

        .usage-reading-label {
            margin-bottom: 7px;
            color: #64748b;
            font-size: 12px;
        }

        .usage-reading-value {
            color: #0f172a;
            font-size: 17px;
            font-weight: 700;
            overflow-wrap: anywhere;
        }

        .usage-card-footer {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 12px;
            margin-top: 16px;
            padding-top: 14px;
            border-top: 1px solid #e2e8f0;
        }

        .usage-reading-date {
            color: #64748b;
            font-size: 12px;
        }

        .usage-image-button {
            border: 0;
            border-radius: 9px;
            padding: 9px 14px;
            background: #2563eb;
            color: white;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
        }

        .usage-image-button:hover {
            background: #1d4ed8;
        }

        .usage-image-button:disabled {
            opacity: 0.6;
            cursor: wait;
        }

        .usage-no-image {
            color: #94a3b8;
            font-size: 12px;
        }

        .usage-empty {
            padding: 36px 18px;
            text-align: center;
            background: #fff;
            border: 1px dashed #cbd5e1;
            border-radius: 14px;
            color: #64748b;
        }

        .usage-error {
            padding: 14px;
            margin-bottom: 16px;
            color: #991b1b;
            background: #fee2e2;
            border-radius: 10px;
        }

        .usage-loading {
            padding: 32px;
            text-align: center;
            color: #64748b;
        }

        .usage-retry-button {
            border: 0;
            border-radius: 9px;
            padding: 10px 16px;
            background: #2563eb;
            color: white;
            font-weight: 600;
            cursor: pointer;
        }

        .usage-image-modal {
            position: fixed;
            inset: 0;
            z-index: 9999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(15, 23, 42, 0.78);
        }

        .usage-image-dialog {
            position: relative;
            width: min(100%, 650px);
            max-height: 90vh;
            padding: 16px;
            background: white;
            border-radius: 16px;
            overflow: auto;
        }

        .usage-image-dialog img {
            display: block;
            width: 100%;
            max-height: 75vh;
            object-fit: contain;
            border-radius: 8px;
        }

        .usage-image-close {
            display: block;
            margin: 0 0 12px auto;
            padding: 7px 12px;
            border: 0;
            border-radius: 8px;
            background: #e2e8f0;
            color: #0f172a;
            cursor: pointer;
        }

        @media (max-width: 600px) {
            .resident-usage-page {
                padding: 4px 0 24px;
            }

            .usage-summary-value {
                font-size: 26px;
            }

            .usage-summary-card {
                padding: 15px;
            }

            .usage-reading-grid {
                grid-template-columns: 1fr 1fr;
            }

            .usage-reading-item:last-child {
                grid-column: span 2;
            }

            .usage-card {
                padding: 14px;
            }

            .usage-card-footer {
                align-items: flex-start;
                flex-direction: column;
            }

            .usage-image-button {
                width: 100%;
            }
        }
    `;

    document.head.appendChild(style);
}

// ========================================
// API: GET USAGE HISTORY
// ========================================

async function fetchUsageHistory(signal) {
    const token = getToken();

    if (!token) {
        throw new Error("ไม่พบ Token กรุณาเข้าสู่ระบบใหม่");
    }

    const response = await fetch(
        `${API_BASE_URL}/resident/usage`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            },
            signal
        }
    );

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            result.message ||
            "ไม่สามารถโหลดประวัติการใช้น้ำได้"
        );
    }

    if (!Array.isArray(result.data)) {
        throw new Error(
            "รูปแบบข้อมูลประวัติการใช้น้ำไม่ถูกต้อง"
        );
    }

    return result.data;
}

// ========================================
// API: GET VERIFIED METER IMAGE
// ========================================

async function fetchUsageImage(readingID) {
    const token = getToken();

    if (!token) {
        throw new Error("ไม่พบ Token กรุณาเข้าสู่ระบบใหม่");
    }

    const response = await fetch(
        `${API_BASE_URL}/resident/usage/${encodeURIComponent(readingID)}/image`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    if (!response.ok) {
        let message = "ไม่สามารถเปิดรูปมิเตอร์ได้";

        try {
            const result = await response.json();
            message = result.message || message;
        } catch {
            // ใช้ข้อความเริ่มต้น
        }

        throw new Error(message);
    }

    const blob = await response.blob();

    if (!blob.type.startsWith("image/")) {
        throw new Error("ข้อมูลที่ได้รับไม่ใช่ไฟล์รูปภาพ");
    }

    return blob;
}

// ========================================
// IMAGE MODAL
// ========================================

function closeImageModal() {
    if (!activeImageModal) return;

    const {
        modal,
        imageURL,
        handleKeydown
    } = activeImageModal;

    URL.revokeObjectURL(imageURL);

    document.removeEventListener(
        "keydown",
        handleKeydown
    );

    modal.remove();
    activeImageModal = null;
}

function showImageModal(blob) {
    closeImageModal();

    const imageURL = URL.createObjectURL(blob);
    const modal = document.createElement("div");
    modal.className = "usage-image-modal";

    const dialog = document.createElement("div");
    dialog.className = "usage-image-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "usage-image-close";
    closeButton.textContent = "ปิด ✕";
    closeButton.setAttribute("aria-label", "ปิดรูปภาพ");

    const image = document.createElement("img");
    image.src = imageURL;
    image.alt = "รูปถ่ายมิเตอร์น้ำที่ผ่านการตรวจสอบแล้ว";

    function handleKeydown(event) {
        if (event.key === "Escape") {
            closeImageModal();
        }
    }

    closeButton.addEventListener("click", closeImageModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeImageModal();
        }
    });

    dialog.appendChild(closeButton);
    dialog.appendChild(image);
    modal.appendChild(dialog);

    document.addEventListener("keydown", handleKeydown);

    activeImageModal = {
        modal,
        imageURL,
        handleKeydown
    };

    document.body.appendChild(modal);
}

// ========================================
// EMPTY STATE
// ========================================

function renderEmptyState(container) {
    container.innerHTML = `
        <div class="resident-usage-page">
            <div class="resident-usage-header">
                <p>
                    ประวัติการจดมิเตอร์และปริมาณการใช้น้ำของคุณ
                </p>
            </div>

            <div class="usage-empty">
                <h3>ยังไม่มีประวัติการใช้น้ำ</h3>
                <p>
                    เมื่อเจ้าหน้าที่ตรวจสอบและยืนยัน
                    การจดมิเตอร์แล้ว ข้อมูลจะแสดงในหน้านี้
                </p>
            </div>
        </div>
    `;
}

// ========================================
// ERROR STATE
// ========================================

function renderErrorState(container, message) {
    container.innerHTML = `
        <div class="resident-usage-page">
            <div class="resident-usage-header">
                <p>
                    ประวัติการจดมิเตอร์และปริมาณการใช้น้ำของคุณ
                </p>
            </div>

            <div class="usage-error">
                ${escapeHTML(message)}
            </div>

            <button
                type="button"
                class="usage-retry-button"
                id="retryResidentUsage"
            >
                ลองโหลดอีกครั้ง
            </button>
        </div>
    `;

    container
        .querySelector("#retryResidentUsage")
        ?.addEventListener("click", () => {
            mountResidentUsageModule(container);
        });
}

function renderUsageChart(records) {
    const chartRecords = records
        .filter(item => {
            const parts = getReadingMonthParts(item.ReadingMonth);

            return (
                !isTestData(item) &&
                parts &&
                item.UsageUnit !== null &&
                item.UsageUnit !== undefined &&
                item.UsageUnit !== "" &&
                Number.isFinite(Number(item.UsageUnit))
            );
        })
        .slice()
        .sort((a, b) => {
            const dateA = getReadingMonthParts(a.ReadingMonth);
            const dateB = getReadingMonthParts(b.ReadingMonth);

            return (
                dateA.year * 12 + dateA.month -
                (dateB.year * 12 + dateB.month)
            );
        });

    if (!chartRecords.length) {
        return `
            <section class="usage-chart-card">
                <div class="usage-chart-title">
                    ปริมาณการใช้น้ำรายเดือน
                </div>
                <div class="usage-chart-empty">
                    ยังไม่มีข้อมูลการใช้น้ำจริงสำหรับแสดงกราฟ
                </div>
            </section>
        `;
    }

    const values = chartRecords.map(item =>
        Number(item.UsageUnit)
    );

    const latest = values[values.length - 1];
    const maxValue = Math.max(...values, 1);
    const minValue = Math.min(...values, 0);

    const width = Math.max(340, chartRecords.length * 58);
    const height = 190;

    const left = 32;
    const right = width - 20;
    const top = 25;
    const bottom = 140;

    const step = chartRecords.length > 1
        ? (right - left) / (chartRecords.length - 1)
        : 0;

    const range = Math.max(maxValue - minValue, 1);

    const points = chartRecords.map((item, index) => {
        const value = Number(item.UsageUnit);

        return {
            x: chartRecords.length === 1
                ? width / 2
                : left + index * step,
            y: bottom - ((value - minValue) / range) *
                (bottom - top - 15),
            value,
            month: formatMonth(item.ReadingMonth)
        };
    });

    const path = points.map((point, index) => {
        if (index === 0) {
            return `M ${point.x} ${point.y}`;
        }

        const previous = points[index - 1];
        const middle = (previous.x + point.x) / 2;

        return `Q ${middle} ${previous.y} ${point.x} ${point.y}`;
    }).join(" ");

    const areaPath = `
        ${path}
        L ${points[points.length - 1].x} ${bottom}
        L ${points[0].x} ${bottom}
        Z
    `;

    const pointHTML = points.map(point => `
        <!-- ตัวเลขปริมาณน้ำเหนือจุด -->
        <text
            x="${point.x}"
            y="${point.y - 13}"
            text-anchor="middle"
            font-size="12"
            font-weight="700"
            fill="#1d4ed8"
        >
            ${formatNumber(point.value)}
        </text>

        <!-- จุดข้อมูล -->
        <circle
            cx="${point.x}"
            cy="${point.y}"
            r="4.5"
            fill="#2563eb"
            stroke="#ffffff"
            stroke-width="2"
        >
            <title>
                ${escapeHTML(point.month)}: ${formatNumber(point.value)} หน่วย
            </title>
        </circle>
    `).join("");

    const labels = points.map(point => `
        <text
            x="${point.x}"
            y="166"
            text-anchor="middle"
            font-size="10"
            fill="#64748b"
        >
            ${escapeHTML(
                (() => {
                    const parts = getReadingMonthParts(
                        chartRecords[points.indexOf(point)].ReadingMonth
                    );

                    return parts
                        ? new Date(
                            parts.year,
                            parts.month - 1,
                            1
                        ).toLocaleDateString("th-TH", {
                            month: "short"
                        })
                        : "";
                })()
            )}
        </text>
    `).join("");

    return `
        <section class="usage-chart-card">

            <div class="usage-chart-header">
                <div>
                    <div class="usage-chart-title">
                        ปริมาณการใช้น้ำรายเดือน
                    </div>

                    <div class="usage-chart-latest">
                        ${formatNumber(latest)}
                        <span class="usage-chart-unit">หน่วย</span>
                    </div>

                    <div class="usage-chart-unit">
                        ปริมาณน้ำที่ใช้ล่าสุด (ข้อมูลจริง)
                    </div>
                </div>
            </div>

            <div class="usage-chart-scroll">
                <svg
                    class="usage-chart-svg"
                    viewBox="0 0 ${width} ${height}"
                    style="min-width:${width}px"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label="กราฟเส้นแสดงปริมาณการใช้น้ำรายเดือน"
                >

                    ${[0, 0.5, 1].map(ratio => {
                        const y = bottom - ratio * (bottom - top);

                        return `
                            <line
                                x1="${left}"
                                y1="${y}"
                                x2="${right}"
                                y2="${y}"
                                stroke="#cbd5e1"
                                stroke-dasharray="4 4"
                                opacity=".55"
                            />
                        `;
                    }).join("")}

                    <path
                        d="${areaPath}"
                        fill="#3b82f6"
                        opacity=".10"
                    />

                    <path
                        d="${path}"
                        fill="none"
                        stroke="#2563eb"
                        stroke-width="3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />

                    ${pointHTML}
                    ${labels}

                </svg>
            </div>

            <div class="usage-chart-legend">
                ● ปริมาณน้ำที่ใช้จริงในแต่ละเดือน
            </div>

        </section>
    `;
}

// ========================================
// RENDER USAGE HISTORY
// ========================================

function renderUsageHistory(container, records) {
    if (!records.length) {
        renderEmptyState(container);
        return;
    }

    // แยกข้อมูลทดสอบออกจากข้อมูลจริง
    const realRecords = records.filter(
        item => !isTestData(item)
    );

    const latestRealUsage = realRecords.length
        ? Number(realRecords[0].UsageUnit) || 0
        : null;

    // แสดง records ทุกแถวตามลำดับจาก API ห้าม filter หรือ sort
    const cards = records.map(item => {
        const octoberTestMonth = isOctoberTestMonth(item);

        const hasImage = Boolean(
            item.VerifiedImageAttemptID
        );

        return `
            <article class="usage-card ${octoberTestMonth ? "test-data" : ""}">

                <div class="usage-card-header">

                    <div class="usage-month">
                        ${escapeHTML(formatMonth(item.ReadingMonth))}
                    </div>

                    <div class="usage-badges">
                        <span class="usage-confirmed">
                            ยืนยันแล้ว
                        </span>

                        ${
                            octoberTestMonth
                                ? `
                                    <span class="usage-test-badge">
                                        ข้อมูลทดสอบ
                                    </span>
                                `
                                : ""
                        }
                    </div>

                </div>

                ${
                    octoberTestMonth
                        ? `
                            <div class="usage-test-notice">
                                <span aria-hidden="true">⚠️</span>
                                <span>
                                    ข้อมูลเดือนตุลาคม 2569 นี้ใช้สำหรับทดสอบระบบ
                                    ไม่ใช้ในการสร้างบิลหรือเรียกเก็บค่าน้ำจริง
                                </span>
                            </div>
                        `
                        : ""
                }

                <div class="usage-reading-grid">

                    <div class="usage-reading-item">
                        <div class="usage-reading-label">
                            เลขมิเตอร์ครั้งก่อน
                        </div>
                        <div class="usage-reading-value">
                            ${formatNumber(item.PreviousReading)}
                        </div>
                    </div>

                    <div class="usage-reading-item">
                        <div class="usage-reading-label">
                            เลขมิเตอร์ครั้งปัจจุบัน
                        </div>
                        <div class="usage-reading-value">
                            ${formatNumber(item.CurrentReading)}
                        </div>
                    </div>

                    <div class="usage-reading-item">
                        <div class="usage-reading-label">
                            ปริมาณน้ำที่ใช้
                        </div>
                        <div class="usage-reading-value">
                            ${formatNumber(item.UsageUnit)} หน่วย
                        </div>
                    </div>

                </div>

                <div class="usage-card-footer">

                    <div class="usage-reading-date">
                        วันที่จดมิเตอร์:
                        ${escapeHTML(formatDate(item.ReadingDate))}
                    </div>

                    ${
                        hasImage
                            ? `
                                <button
                                    type="button"
                                    class="usage-image-button"
                                    data-reading-id="${escapeHTML(item.ReadingID)}"
                                >
                                    ดูรูปมิเตอร์
                                </button>
                            `
                            : `
                                <span class="usage-no-image">
                                    ยังไม่มีรูปมิเตอร์ที่ยืนยันแล้ว
                                </span>
                            `
                    }

                </div>

            </article>
        `;
    }).join("");

    container.innerHTML = `
        <div class="resident-usage-page">

            <div class="resident-usage-header">
                <p>
                    ประวัติการจดมิเตอร์และปริมาณการใช้น้ำของคุณ
                </p>
            </div>

            <!-- Monthly Usage Chart -->
            ${renderUsageChart(realRecords)}

            <!-- Monthly Usage History Cards -->
            <div class="usage-list">
                ${cards}
            </div>

        </div>
    `;
    // ========================================
    // EVENT: OPEN METER IMAGE
    // ========================================

    container
        .querySelectorAll(".usage-image-button")
        .forEach(button => {

            button.addEventListener("click", async () => {
                const readingID = button.dataset.readingId;

                if (!readingID) {
                    showErrorMessage(
                        "ไม่พบรหัสประวัติการใช้น้ำ"
                    );
                    return;
                }

                button.disabled = true;
                button.textContent = "กำลังโหลดรูป...";

                try {
                    const blob = await fetchUsageImage(readingID);

                    // ป้องกันเปิดภาพหลังเปลี่ยนหน้า
                    if (
                        !container.isConnected ||
                        !button.isConnected
                    ) {
                        return;
                    }

                    showImageModal(blob);

                } catch (error) {
                    console.error(
                        "Load meter image error:",
                        error
                    );

                    showErrorMessage(error.message);

                } finally {
                    if (button.isConnected) {
                        button.disabled = false;
                        button.textContent = "ดูรูปมิเตอร์";
                    }
                }
            });
        });
}

// ========================================
// MOUNT MODULE
// ========================================

export async function mountResidentUsageModule(container) {
    if (!container) {
        console.error(
            "Resident usage container not found"
        );
        return;
    }

    const currentRequestId = ++usageRequestId;
    const controller = new AbortController();

    closeImageModal();
    addUsageStyles();

    container.innerHTML = `
        <div class="resident-usage-page">

            <div class="resident-usage-header">
                <p>
                    ประวัติการจดมิเตอร์และปริมาณการใช้น้ำของคุณ
                </p>
            </div>

            <div class="usage-loading">
                กำลังโหลดประวัติการใช้น้ำ...
            </div>

        </div>
    `;

    try {
        const records = await fetchUsageHistory(
            controller.signal
        );

        if (currentRequestId !== usageRequestId) {
            return;
        }

        if (
            !container.isConnected ||
            !container.querySelector(".usage-loading")
        ) {
            return;
        }

        renderUsageHistory(container, records);

    } catch (error) {
        if (error.name === "AbortError") {
            return;
        }

        if (currentRequestId !== usageRequestId) {
            return;
        }

        console.error(
            "Load resident usage error:",
            error
        );

        renderErrorState(
            container,
            error.message || "ไม่สามารถโหลดข้อมูลได้"
        );
    }

    // Cleanup เมื่อเปลี่ยนหน้า
    return () => {
        controller.abort();

        if (currentRequestId === usageRequestId) {
            usageRequestId++;
        }

        closeImageModal();
    };
}
