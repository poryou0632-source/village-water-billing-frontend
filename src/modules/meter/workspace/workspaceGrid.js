// src/modules/meter/workspace/workspaceGrid.js

import { escapeHtml } from "../../../utils/formatter.js";


// =====================================
// Format Thai Month
// =====================================

function formatThaiMonth(dateValue) {

    if (!dateValue) return "";

    const date =
        new Date(dateValue);

    return date.toLocaleDateString(
        "th-TH",
        {
            month: "long",
            year: "numeric"
        }
    );
}


// =====================================
// Alert
// =====================================

function isAlert(reading) {

    return (

        reading.CurrentReading !== null &&

        reading.PreviousReading !== null &&

        Number(reading.CurrentReading) <
        Number(reading.PreviousReading)

    );

}


// =====================================
// Status Badge
// =====================================

function renderStatusBadge(status) {

    switch (status) {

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


        case "Rejected":

            return `
                <span class="status-badge no-history">
                    ✕ ไม่ผ่านการตรวจสอบ
                </span>
            `;


        case "Historical":

            return `
                <span class="status-badge">
                    ประวัติย้อนหลัง
                </span>
            `;


        default:

            return `
                <span class="status-badge">
                    ${escapeHtml(status || "Pending")}
                </span>
            `;

    }

}


// =====================================
// Previous Reading
// =====================================

function renderPreviousReading(reading) {

    if (
        reading.PreviousReading === null ||
        reading.PreviousReading === undefined
    ) {

        return `

            <div class="previous-reading">

                -

            </div>

        `;

    }


    return `

        <div class="previous-reading">

            <div>

                ${escapeHtml(
                    String(
                        reading.PreviousReading
                    )
                )}

            </div>

            ${
                reading.CarryForward
                    ? `

                        <small class="carry-forward">

                            🟡 ใช้ข้อมูลเดือนก่อนหน้า

                            ${
                                reading.PreviousReadingMonth
                                    ? `

                                        <br>

                                        ${formatThaiMonth(
                                            reading.PreviousReadingMonth
                                        )}

                                    `
                                    : ""
                            }

                        </small>

                    `
                    : ""
            }

        </div>

    `;

}


// =====================================
// Render Current Reading Input
// =====================================
// Step 1:
// เพิ่ม data-month ให้ input และปุ่ม AI
// เพื่อให้รู้ว่า MeterID นี้กำลังทำงาน
// ในเดือนอะไร แม้ยังไม่มี ReadingID
// =====================================

function renderCurrentReading(
    reading,
    selectedMonth
) {

    const readingId =
        reading.ReadingID ?? "";

    const meterId =
        reading.MeterID ?? "";

    const readingMonth =
        reading.ReadingMonth ??
        selectedMonth ??
        "2026-10";

    const currentValue =
        reading.CurrentReading ?? "";

    const previousValue =
        reading.PreviousReading ?? "";

    const isVerified =
        reading.Status === "Verified";


    return `

        <div class="reading-input-group">

            <input

                type="number"

                class="current-reading"

                data-id="${readingId}"

                data-meter-id="${meterId}"

                data-month="${readingMonth}"

                data-previous="${previousValue}"

                value="${currentValue}"

                placeholder="กรอกเลขมิเตอร์"

                min="0"

                step="1"

                ${
                    isVerified
                        ? "disabled"
                        : ""
                }

            >


            <button

                type="button"

                class="btn btn-outline btn-sm ai-reading-btn"

                data-id="${readingId}"

                data-meter-id="${meterId}"

                data-month="${readingMonth}"

                ${
                    isVerified
                        ? "disabled"
                        : ""
                }

            >

                📷 อ่านจากภาพ

            </button>

        </div>

    `;

}


// =====================================
// Render Action Button
// =====================================

function renderActionButton(reading) {

    const readingId =
        reading.ReadingID ?? "";

    const meterId =
        reading.MeterID ?? "";


    if (
        reading.Status === "Verified"
    ) {

        return `

            <button

                type="button"

                class="btn btn-warning btn-sm edit-reading"

                data-id="${readingId}"

                data-meter-id="${meterId}"

            >

                ✏️ แก้ไข

            </button>

        `;

    }


    return `

        <button

            type="button"

            class="btn btn-primary btn-sm save-reading"

            data-id="${readingId}"

            data-meter-id="${meterId}"

        >

            💾 บันทึก

        </button>

    `;

}


// =====================================
// Render Grid
// =====================================

export function renderWorkspaceGrid(state) {
    const readings = state.filteredReadings || [];
    const selectedMonth = state.monthFilter || "2026-10";

    const cards = readings.length
        ? readings.map(reading => {
            const readingId = reading.ReadingID ?? "";
            const meterId = reading.MeterID ?? "";
            const readingMonth = reading.ReadingMonth ?? selectedMonth;
            const disabled = reading.Status === "Verified" ? "disabled" : "";
            return `
                <article class="meter-reading-card ${isAlert(reading) ? "row-alert" : ""}"
                    data-id="${readingId}" data-meter-id="${meterId}" data-month="${escapeHtml(String(readingMonth))}"
                    style="background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:18px;margin:0 0 14px;box-shadow:0 4px 14px rgba(15,23,42,.06);">
                    <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;">
                        <div>
                            <div style="font-size:12px;color:#64748b;margin-bottom:4px;">รหัสผู้ใช้น้ำ</div>
                            <div style="font-size:18px;font-weight:800;color:#0f172a;">${escapeHtml(reading.CustomerCode || "-")}</div>
                            <div style="font-size:15px;font-weight:600;margin-top:5px;">${escapeHtml(reading.CustomerName || "-")}</div>
                            <div style="font-size:13px;color:#64748b;margin-top:4px;">บ้านเลขที่ ${escapeHtml(reading.HouseNo || "-")} · มิเตอร์ ${escapeHtml(String(meterId || "-"))}</div>
                        </div>
                        <div>${renderStatusBadge(reading.Status)}</div>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin:18px 0;">
                        <div style="background:#f8fafc;border-radius:12px;padding:12px;">
                            <div style="font-size:12px;color:#64748b;margin-bottom:5px;">เลขครั้งก่อน</div>
                            <div style="font-size:22px;font-weight:700;">${renderPreviousReading(reading)}</div>
                        </div>
                        <div style="background:#eff6ff;border-radius:12px;padding:12px;">
                            <div style="font-size:12px;color:#1d4ed8;margin-bottom:5px;">เลขครั้งนี้</div>
                            ${renderCurrentReading(reading, selectedMonth)}
                        </div>
                        <div style="background:#f8fafc;border-radius:12px;padding:12px;">
                            <div style="font-size:12px;color:#64748b;margin-bottom:5px;">ปริมาณใช้น้ำ</div>
                            <div class="usage-value" id="usage-${readingId || meterId}" style="font-size:22px;font-weight:700;">${reading.UsageUnit == null ? "-" : escapeHtml(String(reading.UsageUnit))}</div>
                        </div>
                    </div>
                    ${reading.Remark ? `<div style="margin-bottom:12px;padding:10px 12px;background:#fffbeb;border-radius:10px;color:#92400e;font-size:13px;">📝 หมายเหตุ: ${escapeHtml(reading.Remark)}</div>` : ""}
                    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                        <label class="btn btn-outline meter-upload-label" style="cursor:pointer;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 16px;border-radius:10px;">
                            🖼️ อัปโหลดรูปจากอุปกรณ์
                            <input
                                type="file"
                                class="meter-image-upload-input"
                                accept="image/jpeg,image/png,image/webp"
                                data-id="${readingId}"
                                data-meter-id="${meterId}"
                                data-month="${escapeHtml(String(readingMonth))}"
                                style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;clip:rect(0,0,0,0);"
                            >
                        </label>
                        ${renderActionButton(reading)}
                    </div>
                </article>
            `;
        }).join("")
        : `<div style="padding:32px 16px;text-align:center;color:#64748b;background:#f8fafc;border-radius:14px;">ไม่พบข้อมูลผู้ใช้น้ำ</div>`;

    return `
        <div class="meter-reading-card-list" style="display:flex;flex-direction:column;gap:2px;">
            ${cards}
        </div>
    `;
}
