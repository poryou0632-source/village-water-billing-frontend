
import {
    navigate,
    getNavigationState
} from "../../../js/router.js";

import {
    loadMeterReadingHistory
} from "../../../js/services/meterService.js";

import { escapeHtml } from "../../../utils/formatter.js";
import "./history.css";

const PAGE_SIZE = 10;

const MONTHS = [
    "มกราคม", "กุมภาพันธ์", "มีนาคม",
    "เมษายน", "พฤษภาคม", "มิถุนายน",
    "กรกฎาคม", "สิงหาคม", "กันยายน",
    "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
];

// =====================================
// Date Helpers
// =====================================

function getDateParts(value) {
    if (!value) return null;

    const match = String(value).slice(0, 10)
        .match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (!match) return null;

    return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3])
    };
}

function getDateValue(value) {
    const parts = getDateParts(value);

    if (!parts) return 0;

    return parts.year * 10000 +
        parts.month * 100 +
        parts.day;
}

function formatDate(value) {
    if (!value) return "-";

    const parts = getDateParts(value);

    if (parts) {
        return `${String(parts.day).padStart(2, "0")}/${
            String(parts.month).padStart(2, "0")
        }/${parts.year + 543}`;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "-"
        : date.toLocaleDateString("th-TH");
}

function formatThaiMonth(value) {
    const parts = getDateParts(value);

    if (!parts) return "-";

    return `${MONTHS[parts.month - 1] || "-"} ${parts.year + 543}`;
}

function formatNumber(value) {
    if (value === null || value === undefined || value === "") {
        return "-";
    }

    const number = Number(value);

    return Number.isFinite(number)
        ? number.toLocaleString("th-TH")
        : escapeHtml(String(value));
}

function sortLatestFirst(data) {
    return [...data].sort((a, b) => {
        const dateDifference =
            getDateValue(b.ReadingMonth) -
            getDateValue(a.ReadingMonth);

        if (dateDifference !== 0) {
            return dateDifference;
        }

        // เดือนเดียวกันให้รายการ ReadingID ใหม่กว่าอยู่ก่อน
        return Number(b.ReadingID || 0) -
            Number(a.ReadingID || 0);
    });
}

// =====================================
// Status
// =====================================

function formatStatus(status) {
    switch (String(status || "")) {
        case "Confirmed":
        case "Verified":
            return `<span class="history-status confirmed">✔ ยืนยันแล้ว</span>`;

        case "Pending":
            return `<span class="history-status pending">⏳ รอดำเนินการ</span>`;

        case "Rejected":
            return `<span class="history-status rejected">✖ ไม่ผ่านการตรวจสอบ</span>`;

        case "Historical":
            return `<span class="history-status historical">📁 ข้อมูลย้อนหลัง</span>`;

        default:
            return `<span class="history-status">${escapeHtml(status || "-")}</span>`;
    }
}

// =====================================
// Anomaly
// =====================================

function renderAnomaly(reading) {
    const anomaly = reading.Anomaly;
    const message = reading.AnomalyMessage;

    if (
        reading.IsRollover === true ||
        anomaly === "METER_ROLLOVER"
    ) {
        return `
            <div class="history-anomaly rollover">
                <strong>🔄 มิเตอร์วนรอบ</strong>
                <small>${escapeHtml(message || "ตรวจพบการวนรอบของเลขมิเตอร์")}</small>
            </div>
        `;
    }

    if (anomaly === "READING_DECREASE") {
        return `
            <div class="history-anomaly warning">
                <strong>⚠️ เลขมิเตอร์ลดลง</strong>
                <small>${escapeHtml(message || "เลขมิเตอร์ครั้งนี้น้อยกว่าครั้งก่อน")}</small>
            </div>
        `;
    }

    if (anomaly === "INVALID_READING") {
        return `
            <div class="history-anomaly danger">
                <strong>❗ ข้อมูลไม่ถูกต้อง</strong>
                <small>${escapeHtml(message || "กรุณาตรวจสอบข้อมูลเลขมิเตอร์")}</small>
            </div>
        `;
    }

    if (anomaly && anomaly !== "NORMAL") {
        return `
            <div class="history-anomaly warning">
                <strong>⚠️ พบความผิดปกติ</strong>
                <small>${escapeHtml(message || anomaly)}</small>
            </div>
        `;
    }

    return `<span class="history-normal">✔ ปกติ</span>`;
}

// =====================================
// Summary
// =====================================

function renderSummary(data) {
    const anomalyCount = data.filter(item =>
        item.Anomaly && item.Anomaly !== "NORMAL"
    ).length;

    const rolloverCount = data.filter(item =>
        item.IsRollover === true ||
        item.Anomaly === "METER_ROLLOVER"
    ).length;

    return `
        <section class="history-summary">
            <div class="history-summary-card">
                <span class="history-summary-icon">📋</span>
                <div>
                    <small>ประวัติทั้งหมด</small>
                    <strong>${formatNumber(data.length)}</strong>
                    <small>รายการ</small>
                </div>
            </div>

            <div class="history-summary-card">
                <span class="history-summary-icon">⚠️</span>
                <div>
                    <small>รายการผิดปกติ</small>
                    <strong>${formatNumber(anomalyCount)}</strong>
                    <small>รายการ</small>
                </div>
            </div>

            <div class="history-summary-card">
                <span class="history-summary-icon">🔄</span>
                <div>
                    <small>มิเตอร์วนรอบ</small>
                    <strong>${formatNumber(rolloverCount)}</strong>
                    <small>รายการ</small>
                </div>
            </div>
        </section>
    `;
}

// =====================================
// Customer Information
// =====================================

function renderCustomerInfo(reading, meterId) {
    return `
        <section class="history-customer-info">
            <div>
                <small>รหัสผู้ใช้น้ำ</small>
                <strong>${escapeHtml(reading?.CustomerCode || "-")}</strong>
            </div>

            <div>
                <small>ชื่อผู้ใช้น้ำ</small>
                <strong>${escapeHtml(reading?.CustomerName || "-")}</strong>
            </div>

            <div>
                <small>บ้านเลขที่</small>
                <strong>${escapeHtml(reading?.HouseNo || "-")}</strong>
            </div>

            <div>
                <small>รหัสมิเตอร์</small>
                <strong>${formatNumber(meterId)}</strong>
            </div>
        </section>
    `;
}

// =====================================
// Filter
// =====================================

function getAvailableYears(data) {
    return [...new Set(
        data
            .map(item => {
                const parts = getDateParts(item.ReadingMonth);
                return parts ? parts.year : null;
            })
            .filter(Boolean)
    )].sort((a, b) => b - a);
}

function renderFilters(data) {
    const years = getAvailableYears(data);

    return `
        <section class="history-filters">
            <div class="history-filter-group">
                <label for="historyMonth">เดือน</label>
                <select id="historyMonth">
                    <option value="">ทุกเดือน</option>
                    ${MONTHS.map((month, index) => `
                        <option value="${String(index + 1).padStart(2, "0")}">
                            ${month}
                        </option>
                    `).join("")}
                </select>
            </div>

            <div class="history-filter-group">
                <label for="historyYear">ปี</label>
                <select id="historyYear">
                    <option value="">ทุกปี</option>
                    ${years.map(year => `
                        <option value="${year}">${year + 543}</option>
                    `).join("")}
                </select>
            </div>

            <div class="history-search-group">
                <label for="historySearch">ค้นหาประวัติ</label>
                <input
                    type="search"
                    id="historySearch"
                    placeholder="ค้นหาเดือน เลขมิเตอร์ หรือสถานะ..."
                    autocomplete="off"
                >
            </div>

            <button
                type="button"
                class="btn btn-outline"
                data-history-reset
            >
                ล้างตัวกรอง
            </button>
        </section>
    `;
}

// =====================================
// Table
// =====================================

function renderHistoryTable(data, page) {
    if (!data.length) {
        return `
            <div class="history-empty">
                <div>📭</div>
                <h3>ไม่พบประวัติการอ่านมิเตอร์</h3>
                <p>ลองเปลี่ยนตัวกรองหรือคำค้นหาอีกครั้ง</p>
            </div>
        `;
    }

    const start = (page - 1) * PAGE_SIZE;
    const pageData = data.slice(start, start + PAGE_SIZE);

    const rows = pageData.map((reading, index) => `
        <tr>
            <td>${start + index + 1}</td>

            <td>
                <strong>${escapeHtml(formatThaiMonth(reading.ReadingMonth))}</strong>
            </td>

            <td class="history-number">
                ${formatNumber(reading.PreviousReading)}
            </td>

            <td class="history-number">
                ${formatNumber(reading.CurrentReading)}
            </td>

            <td class="history-number history-usage">
                ${formatNumber(reading.UsageUnit)}
            </td>

            <td>${escapeHtml(formatDate(reading.ReadingDate))}</td>

            <td>${formatNumber(reading.ReaderID)}</td>

            <td>${formatStatus(reading.Status)}</td>

            <td class="history-anomaly-cell">
                ${renderAnomaly(reading)}
            </td>
        </tr>
    `).join("");

    return `
        <div class="history-table-wrapper">
            <table class="history-table">
                <thead>
                    <tr>
                        <th>ลำดับ</th>
                        <th>เดือนที่อ่าน</th>
                        <th>เลขครั้งก่อน</th>
                        <th>เลขครั้งนี้</th>
                        <th>ปริมาณใช้น้ำ</th>
                        <th>วันที่อ่าน</th>
                        <th>ผู้บันทึก</th>
                        <th>สถานะ</th>
                        <th>ผลตรวจสอบ</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}

// =====================================
// Pagination
// =====================================

function renderPagination(total, page) {
    const totalPages = Math.ceil(total / PAGE_SIZE);

    if (totalPages <= 1) return "";

    const start = (page - 1) * PAGE_SIZE + 1;
    const end = Math.min(page * PAGE_SIZE, total);

    return `
        <nav class="history-pagination" aria-label="เปลี่ยนหน้าประวัติ">
            <span class="history-pagination-info">
                แสดง ${start}-${end} จาก ${total} รายการ
            </span>

            <div class="history-pagination-actions">
                <button
                    type="button"
                    class="btn btn-outline"
                    data-history-page="${page - 1}"
                    ${page <= 1 ? "disabled" : ""}
                >
                    ← ก่อนหน้า
                </button>

                <span class="history-page-number">
                    หน้า ${page} / ${totalPages}
                </span>

                <button
                    type="button"
                    class="btn btn-outline"
                    data-history-page="${page + 1}"
                    ${page >= totalPages ? "disabled" : ""}
                >
                    ถัดไป →
                </button>
            </div>
        </nav>
    `;
}

// =====================================
// Loading / Error
// =====================================

function renderLoading() {
    return `
        <div class="history-loading">
            <div class="history-spinner"></div>
            <p>กำลังโหลดประวัติการอ่านมิเตอร์...</p>
        </div>
    `;
}

function renderError(message) {
    return `
        <div class="history-error">
            <div>⚠️</div>
            <h3>ไม่สามารถโหลดข้อมูลได้</h3>
            <p>${escapeHtml(message || "เกิดข้อผิดพลาด")}</p>
            <button type="button" class="btn btn-primary" data-history-retry>
                🔄 ลองอีกครั้ง
            </button>
        </div>
    `;
}

// =====================================
// Main Module
// =====================================

export function mountMeterHistoryModule(root) {
    const navigationState = getNavigationState();
    const meterId = Number(navigationState?.meterId);

    let allReadings = [];
    let currentPage = 1;
    let isLoading = false;
    let destroyed = false;

    renderLayout();

    function renderLayout() {
        root.innerHTML = `
            <div class="meter-history-page">
                <header class="history-page-header">
                    <div>
                        <div class="history-breadcrumb">
                            จัดการมิเตอร์น้ำ / ประวัติการอ่านมิเตอร์
                        </div>
                        <h2>📋 ประวัติการอ่านมิเตอร์</h2>
                        <p>ตรวจสอบประวัติการบันทึกเลขมิเตอร์ย้อนหลัง</p>
                    </div>

                    <button
                        type="button"
                        class="btn btn-outline"
                        data-history-back
                    >
                        ← กลับหน้าบันทึกมิเตอร์
                    </button>
                </header>

                <main id="meterHistoryContent">
                    ${renderLoading()}
                </main>

                <footer class="history-page-footer">
                    <span>ระบบประวัติการอ่านมิเตอร์น้ำ</span>
                    <span>Anomaly Detection</span>
                </footer>
            </div>
        `;
    }

    // ---------------------------------
    // Filter Data
    // ---------------------------------

    function getFilteredReadings() {
        const month = root.querySelector("#historyMonth")?.value || "";
        const year = root.querySelector("#historyYear")?.value || "";
        const search = (
            root.querySelector("#historySearch")?.value || ""
        ).trim().toLowerCase();

        return sortLatestFirst(allReadings).filter(reading => {
            const parts = getDateParts(reading.ReadingMonth);

            if (month && parts?.month !== Number(month)) {
                return false;
            }

            if (year && parts?.year !== Number(year)) {
                return false;
            }

            if (search) {
                const searchable = [
                    formatThaiMonth(reading.ReadingMonth),
                    reading.PreviousReading,
                    reading.CurrentReading,
                    reading.UsageUnit,
                    reading.Status,
                    reading.Anomaly,
                    reading.AnomalyMessage,
                    reading.ReaderID
                ].join(" ").toLowerCase();

                if (!searchable.includes(search)) {
                    return false;
                }
            }

            return true;
        });
    }

    // ---------------------------------
    // Render Content
    // ---------------------------------

    function renderContent() {
        const content = root.querySelector("#meterHistoryContent");
        if (!content) return;

        const filtered = getFilteredReadings();

        const totalPages = Math.max(
            1,
            Math.ceil(filtered.length / PAGE_SIZE)
        );

        currentPage = Math.min(currentPage, totalPages);

        content.innerHTML = `
            ${renderCustomerInfo(allReadings[0], meterId)}

            ${renderSummary(allReadings)}

            ${renderFilters(allReadings)}

            <section class="history-table-section">
                <div class="history-table-header">
                    <div>
                        <h3>รายการประวัติการอ่านมิเตอร์</h3>
                        <p>เรียงจากเดือนล่าสุดไปเดือนเก่าสุด</p>
                    </div>

                    <span class="history-total">
                        ${formatNumber(filtered.length)} รายการ
                    </span>
                </div>

                ${renderHistoryTable(filtered, currentPage)}

                ${renderPagination(filtered.length, currentPage)}
            </section>

            <div class="history-note">
                <strong>หมายเหตุ:</strong>
                ผลตรวจจับความผิดปกติใช้เพื่อช่วยในการตรวจสอบเท่านั้น
                ไม่เปลี่ยนแปลงปริมาณการใช้น้ำหรือสถานะการชำระเงิน
            </div>
        `;
    }

    // ---------------------------------
    // Load History
    // ---------------------------------

    async function loadHistory() {
        if (isLoading || destroyed) return;

        if (!Number.isInteger(meterId) || meterId <= 0) {
            const content = root.querySelector("#meterHistoryContent");

            if (content) {
                content.innerHTML = renderError(
                    "ไม่พบรหัสมิเตอร์ กรุณากลับไปเลือกมิเตอร์อีกครั้ง"
                );
            }

            return;
        }

        isLoading = true;

        const content = root.querySelector("#meterHistoryContent");

        if (content) {
            content.innerHTML = renderLoading();
        }

        try {
            const response = await loadMeterReadingHistory(meterId);

            if (destroyed) return;

            if (!response || !Array.isArray(response.data)) {
                throw new Error(
                    response?.message || "รูปแบบข้อมูลประวัติไม่ถูกต้อง"
                );
            }

            // เรียงเดือนล่าสุดก่อน โดยไม่แก้ไขข้อมูลต้นฉบับ
            allReadings = sortLatestFirst(response.data);

            currentPage = 1;
            renderContent();

        } catch (error) {
            console.error("Load Meter History Error:", error);

            if (!destroyed && content) {
                content.innerHTML = renderError(
                    error?.message || "เกิดข้อผิดพลาดในการโหลดข้อมูล"
                );
            }
        } finally {
            isLoading = false;
        }
    }

    // ---------------------------------
    // Events
    // ---------------------------------

    function handleChange(event) {
        if (
            event.target.matches("#historyMonth") ||
            event.target.matches("#historyYear")
        ) {
            currentPage = 1;
            renderContent();
        }
    }

    function handleInput(event) {
        if (event.target.matches("#historySearch")) {
            currentPage = 1;

            // คงค่า input ไว้หลัง render
            const cursor = event.target.selectionStart;
            const value = event.target.value;

            renderContent();

            const searchInput = root.querySelector("#historySearch");

            if (searchInput) {
                searchInput.value = value;
                searchInput.focus();

                if (cursor !== null) {
                    searchInput.setSelectionRange(cursor, cursor);
                }
            }
        }
    }

    function handleClick(event) {
        const backButton = event.target.closest("[data-history-back]");

        if (backButton) {
            navigate("meters");
            return;
        }

        const retryButton = event.target.closest("[data-history-retry]");

        if (retryButton) {
            loadHistory();
            return;
        }

        const resetButton = event.target.closest("[data-history-reset]");

        if (resetButton) {
            currentPage = 1;
            renderContent();
            return;
        }

        const pageButton = event.target.closest("[data-history-page]");

        if (pageButton && !pageButton.disabled) {
            const nextPage = Number(pageButton.dataset.historyPage);

            if (Number.isInteger(nextPage) && nextPage > 0) {
                currentPage = nextPage;
                renderContent();
            }
        }
    }

    root.addEventListener("change", handleChange);
    root.addEventListener("input", handleInput);
    root.addEventListener("click", handleClick);

    loadHistory();

    // ---------------------------------
    // Cleanup
    // ---------------------------------

    return () => {
        destroyed = true;

        root.removeEventListener("change", handleChange);
        root.removeEventListener("input", handleInput);
        root.removeEventListener("click", handleClick);
    };
}
