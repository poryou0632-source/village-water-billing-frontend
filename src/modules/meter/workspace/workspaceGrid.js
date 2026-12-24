
// src/modules/meter/workspace/workspaceGrid.js

import { escapeHtml } from "../../../utils/formatter.js";

function formatThaiMonth(dateValue) {
    if (!dateValue) return "";

    return new Date(dateValue).toLocaleDateString("th-TH", {
        month: "long",
        year: "numeric"
    });
}

function renderStatusBadge(status) {
    switch (status) {
        case "Confirmed":
        case "Verified":
            return `
                <span class="status-badge confirmed">
                    ✔ ยืนยันแล้ว
                </span>
            `;

        case "Pending":
            return `
                <span class="status-badge pending">
                    ⏳ รอดำเนินการ
                </span>
            `;

        case "No History":
            return `
                <span class="status-badge no-history">
                    ⚪ ไม่มีประวัติ
                </span>
            `;

        default:
            return `
                <span class="status-badge">
                    ${escapeHtml(status ?? "")}
                </span>
            `;
    }
}

function renderPreviousReading(reading) {
    if (reading.PreviousReading == null) return "-";

    return `
        <div class="previous-reading-value">
            ${escapeHtml(String(reading.PreviousReading))}
        </div>

        ${reading.CarryForward ? `
            <small class="carry-forward">
                🟡 ใช้ข้อมูลย้อนหลัง<br>
                จากเดือน ${escapeHtml(
                    formatThaiMonth(reading.PreviousReadingMonth)
                )}
            </small>
        ` : ""}
    `;
}

function readingKey(reading) {
    if (reading.ReadingID != null) {
        return `reading:${reading.ReadingID}`;
    }

    return `customer:${reading.CustomerID ?? reading.CustomerCode}:${reading.MeterNo}`;
}

export function getReadingKey(reading) {
    return readingKey(reading);
}

export function renderWorkspaceGrid(state, currentIndex = 0) {
    const readings = state.filteredReadings || [];

    if (!readings.length) {
        return `
            <div class="card meter-empty-state">
                <div class="meter-empty-icon">🔎</div>
                <p>ไม่พบข้อมูลผู้ใช้น้ำ</p>
            </div>
        `;
    }

    const index = Math.max(
        0,
        Math.min(currentIndex, readings.length - 1)
    );

    const reading = readings[index];

    const id = escapeHtml(String(reading.ReadingID ?? ""));

    const meterId = Number(reading.MeterID);

    const validMeterId =
        Number.isInteger(meterId) && meterId > 0;

    const meterIdAttr = validMeterId
        ? escapeHtml(String(meterId))
        : "";

    const readingMonth = String(
        reading.ReadingMonth ?? state.monthFilter ?? ""
    );

    const validMonth =
        /^\d{4}-(0[1-9]|1[0-2])$/.test(readingMonth);

    const monthAttr = validMonth
        ? escapeHtml(readingMonth)
        : "";

    const status = reading.Status;
    const isConfirmed = status === "Confirmed";

    const currentReading = reading.CurrentReading == null
        ? ""
        : escapeHtml(String(reading.CurrentReading));

    const previousReading = reading.PreviousReading == null
        ? ""
        : escapeHtml(String(reading.PreviousReading));

    const usageUnit = reading.UsageUnit == null
        ? "-"
        : escapeHtml(String(reading.UsageUnit));

    return `
        <section
            class="meter-reading-view"
            aria-label="รายการมิเตอร์ลูกบ้าน"
        >
            <article class="card meter-reading-card">

                <!-- Customer information -->
                <header class="meter-reading-card-header">

                    <div class="meter-customer-info">
                        <div class="meter-customer-code-label">
                            รหัสผู้ใช้น้ำ
                        </div>

                        <div class="meter-customer-code">
                            ${escapeHtml(reading.CustomerCode || "-")}
                        </div>

                        <h3 class="meter-customer-name">
                            ${escapeHtml(
                                reading.CustomerName || "ไม่ระบุชื่อ"
                            )}
                        </h3>

                        <div class="meter-customer-meta">
                            บ้านเลขที่ ${escapeHtml(reading.HouseNo || "-")}
                            · มิเตอร์ ${escapeHtml(reading.MeterNo || "-")}
                        </div>
                    </div>

                    ${renderStatusBadge(status)}

                </header>

                <!-- Meter reading information -->
                <div class="meter-reading-fields">

                    <section class="meter-reading-field">
                        <div class="meter-reading-label">
                            เลขครั้งก่อน
                        </div>

                        <div class="meter-reading-value">
                            ${renderPreviousReading(reading)}
                        </div>
                    </section>

                    <section class="meter-reading-field meter-current-field">

                        <label
                            class="meter-reading-label"
                            for="currentReading-${id}"
                        >
                            เลขครั้งนี้
                        </label>

                        <input
                            id="currentReading-${id}"
                            type="number"
                            inputmode="numeric"
                            class="current-reading meter-current-input"
                            data-id="${id}"
                            data-meter-id="${meterIdAttr}"
                            data-month="${monthAttr}"
                            data-previous="${previousReading}"
                            value="${currentReading}"
                            placeholder="กรอกเลขมิเตอร์"
                            ${isConfirmed ? "disabled" : ""}
                        >

                    </section>

                    <section class="meter-reading-field">
                        <div class="meter-reading-label">
                            ปริมาณใช้น้ำ
                        </div>

                        <div
                            class="meter-reading-value meter-usage-value"
                            id="usage-${id}"
                        >
                            ${usageUnit}
                        </div>
                    </section>

                </div>

                <!-- Camera and upload actions -->
                <footer class="meter-reading-card-actions">

                    <button
                        type="button"
                        class="btn btn-outline meter-ai-reading-btn ai-reading-btn"
                        data-id="${id}"
                        data-meter-id="${meterIdAttr}"
                        data-month="${monthAttr}"
                        ${isConfirmed ? "disabled" : ""}
                    >
                        📷 ถ่ายภาพมิเตอร์
                    </button>

                    <label class="btn btn-outline meter-upload-label">
                        🖼️ อัปโหลดภาพ

                        <input
                            type="file"
                            class="meter-image-upload-input visually-hidden"
                            accept="image/*"
                            data-id="${id}"
                            data-meter-id="${meterIdAttr}"
                            data-month="${monthAttr}"
                            aria-label="อัปโหลดรูปมิเตอร์จากอุปกรณ์"
                            ${isConfirmed ? "disabled" : ""}
                        >
                    </label>

                    ${isConfirmed ? `
                        <button
                            type="button"
                            class="btn btn-warning meter-save-action edit-reading"
                            data-id="${id}"
                            data-meter-id="${meterIdAttr}"
                            data-month="${monthAttr}"
                        >
                            ✏️ แก้ไขข้อมูล
                        </button>
                    ` : `
                        <button
                            type="button"
                            class="btn btn-primary meter-save-action save-reading"
                            data-id="${id}"
                            data-meter-id="${meterIdAttr}"
                            data-month="${monthAttr}"
                        >
                            💾 บันทึกข้อมูล
                        </button>
                    `}

                </footer>

                <!-- Additional actions -->
                <button
                    type="button"
                    class="btn btn-outline meter-change-request"
                    data-id="${id}"
                >
                    📝 ส่งคำร้องเปลี่ยน/แก้ไขมิเตอร์
                </button>

                <button
                    type="button"
                    class="btn btn-outline meter-history-btn"
                    data-meter-history
                    data-meter-id="${meterIdAttr}"
                    ${!validMeterId ? "disabled" : ""}
                >
                    📋 ประวัติการอ่านมิเตอร์
                </button>

            </article>

            <!-- Customer navigation -->
            <nav
                class="meter-reading-pagination"
                aria-label="เปลี่ยนลูกบ้าน"
            >

                <button
                    type="button"
                    class="btn btn-outline"
                    data-meter-nav="previous"
                    ${readings.length < 2 ? "disabled" : ""}
                >
                    ← ก่อนหน้า
                </button>

                <span class="meter-reading-count">
                    ${index + 1} / ${readings.length}
                </span>

                <button
                    type="button"
                    class="btn btn-outline"
                    data-meter-nav="next"
                    ${readings.length < 2 ? "disabled" : ""}
                >
                    ถัดไป →
                </button>

            </nav>

        </section>
    `;
}
