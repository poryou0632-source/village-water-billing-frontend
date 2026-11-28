
import { API_BASE_URL } from "../../api/config.js";

const TOKEN_KEY = "smart-village-auth-token";

// ป้องกันผลลัพธ์จากการโหลดครั้งเก่ามาแสดงทับหน้าใหม่
let usageRequestId = 0;

// เก็บ Modal ที่เปิดอยู่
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

    if (!Number.isFinite(number)) {
        return "-";
    }

    return number.toLocaleString("th-TH", {
        maximumFractionDigits: 3
    });
}

// แปลงวันที่โดยไม่ให้วันที่แบบ YYYY-MM-DD
// คลาดเคลื่อนจาก Time Zone
function parseLocalDate(value) {
    if (!value) return null;

    if (value instanceof Date) {
        return Number.isNaN(value.getTime())
            ? null
            : value;
    }

    const text = String(value);

    const dateOnlyMatch = text.match(
        /^(\d{4})-(\d{2})-(\d{2})$/
    );

    if (dateOnlyMatch) {
        const [, year, month, day] = dateOnlyMatch;

        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        );
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? null
        : date;
}

function formatMonth(value) {
    const date = parseLocalDate(value);

    if (!date) return "-";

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

        .resident-usage-header h2 {
            margin: 0 0 8px;
            font-size: 24px;
            font-weight: 700;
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

        .usage-confirmed {
            padding: 5px 10px;
            color: #166534;
            background: #dcfce7;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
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

            .resident-usage-header h2 {
                font-size: 21px;
            }

            .usage-summary-value {
                font-size: 26px;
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
        throw new Error(
            "ไม่พบ Token กรุณาเข้าสู่ระบบใหม่"
        );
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
        throw new Error(
            "ไม่พบ Token กรุณาเข้าสู่ระบบใหม่"
        );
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
        throw new Error(
            "ข้อมูลที่ได้รับไม่ใช่ไฟล์รูปภาพ"
        );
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

    closeButton.addEventListener(
        "click",
        closeImageModal
    );

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeImageModal();
        }
    });

    dialog.appendChild(closeButton);
    dialog.appendChild(image);
    modal.appendChild(dialog);

    document.addEventListener(
        "keydown",
        handleKeydown
    );

    activeImageModal = {
        modal,
        imageURL,
        handleKeydown
    };

    document.body.appendChild(modal);
}

// ========================================
// RENDER EMPTY STATE
// ========================================

function renderEmptyState(container) {
    container.innerHTML = `
        <div class="resident-usage-page">
            <div class="resident-usage-header">
                <h2>การใช้น้ำ</h2>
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
// RENDER ERROR STATE
// ========================================

function renderErrorState(container, message) {
    container.innerHTML = `
        <div class="resident-usage-page">
            <div class="resident-usage-header">
                <h2>การใช้น้ำ</h2>
                <p>
                    ประวัติการจดมิเตอร์และปริมาณการใช้น้ำของคุณ
                </p>
            </div>

            <div class="usage-error">
                ${escapeHTML(message)}
            </div>

            <button
                type="button"
                class="btn btn-primary"
                id="retryResidentUsage"
            >
                ลองโหลดอีกครั้ง
            </button>
        </div>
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

    const latestUsage =
        Number(records[0].UsageUnit) || 0;

    const cards = records.map(item => {

        const hasImage = Boolean(
            item.VerifiedImageAttemptID
        );

        return `
            <article class="usage-card">

                <div class="usage-card-header">

                    <div class="usage-month">
                        ${escapeHTML(formatMonth(item.ReadingMonth))}
                    </div>

                    <span class="usage-confirmed">
                        ยืนยันแล้ว
                    </span>

                </div>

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
                <h2>การใช้น้ำ</h2>

                <p>
                    ประวัติการจดมิเตอร์และปริมาณการใช้น้ำของคุณ
                </p>
            </div>

            <div class="usage-summary-card">

                <div>
                    <div class="usage-summary-label">
                        ปริมาณน้ำที่ใช้ล่าสุด
                    </div>

                    <div class="usage-summary-value">
                        ${formatNumber(latestUsage)}
                    </div>

                    <div class="usage-summary-unit">
                        หน่วย (ตามรอบจดมิเตอร์ล่าสุด)
                    </div>
                </div>

                <div>
                    <div class="usage-summary-label">
                        จำนวนรอบที่ยืนยันแล้ว
                    </div>

                    <div class="usage-summary-value">
                        ${records.length}
                    </div>

                    <div class="usage-summary-unit">
                        รอบการจดมิเตอร์
                    </div>
                </div>

            </div>

            <div class="usage-list">
                ${cards}
            </div>

        </div>
    `;

    // Event: เปิดรูปมิเตอร์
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

                    const blob = await fetchUsageImage(
                        readingID
                    );

                    // ป้องกันการเปิดรูปหลังออกจากหน้า
                    if (!container.querySelector(".usage-card")) {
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
                <h2>การใช้น้ำ</h2>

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

        // ตรวจสอบว่าเป็นคำขอล่าสุดหรือไม่
        if (currentRequestId !== usageRequestId) {
            return;
        }

        // ตรวจสอบว่าหน้านี้ยังแสดงอยู่หรือไม่
        if (
            !container.isConnected ||
            !container.querySelector(".usage-loading")
        ) {
            return;
        }

        renderUsageHistory(
            container,
            records
        );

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
