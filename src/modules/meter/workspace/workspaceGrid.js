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

    const readings =
        state.filteredReadings || [];


    // =================================
    // เดือนที่กำลังเปิดอยู่
    // =================================

    const selectedMonth =
        state.monthFilter ||
        "2026-10";


    const rows =

        readings.length

            ? readings.map(

                reading => `

<tr

    data-id="${reading.ReadingID ?? ""}"

    data-meter-id="${reading.MeterID ?? ""}"

    data-month="${
        reading.ReadingMonth ??
        selectedMonth
    }"

    class="${
        isAlert(reading)
            ? "row-alert"
            : ""
    }"

>

    <!-- ============================== -->
    <!-- บ้านเลขที่ -->
    <!-- ============================== -->

    <td>

        ${escapeHtml(
            reading.HouseNo || "-"
        )}

    </td>


    <!-- ============================== -->
    <!-- ผู้ใช้น้ำ -->
    <!-- ============================== -->

    <td>

        <div class="customer-info">

            <div class="customer-name">

                ${escapeHtml(
                    reading.CustomerName || "-"
                )}

            </div>


            <div class="meter-no">

                มิเตอร์ :

                ${escapeHtml(
                    reading.MeterID ?? "-"
                )}

            </div>

        </div>

    </td>


    <!-- ============================== -->
    <!-- เลขมิเตอร์ครั้งก่อน -->
    <!-- ============================== -->

    <td class="text-center">

        ${renderPreviousReading(
            reading
        )}

    </td>


    <!-- ============================== -->
    <!-- เลขมิเตอร์ครั้งปัจจุบัน -->
    <!-- ============================== -->

    <td>

        ${renderCurrentReading(
            reading,
            selectedMonth
        )}

    </td>


    <!-- ============================== -->
    <!-- ปริมาณใช้น้ำ -->
    <!-- ============================== -->

    <td>

        <span

            class="usage-value"

            id="usage-${
                reading.ReadingID ??
                reading.MeterID
            }"

        >

            ${
                reading.UsageUnit === null ||
                reading.UsageUnit === undefined

                    ? "-"

                    : escapeHtml(
                        String(
                            reading.UsageUnit
                        )
                    )
            }

        </span>

    </td>


    <!-- ============================== -->
    <!-- สถานะ -->
    <!-- ============================== -->

    <td>

        ${renderStatusBadge(
            reading.Status
        )}

    </td>


    <!-- ============================== -->
    <!-- จัดการ -->
    <!-- ============================== -->

    <td>

        ${renderActionButton(
            reading
        )}

    </td>

</tr>

`

            ).join("")

            : `

<tr>

    <td colspan="7">

        ไม่พบข้อมูลผู้ใช้น้ำ

    </td>

</tr>

`;


    // =================================
    // Return Table
    // =================================

    return `

        <div class="card table-wrap">

            <table class="data-table">

                <thead>

                    <tr>

                        <th width="100">

                            บ้านเลขที่

                        </th>


                        <th>

                            ผู้ใช้น้ำ

                        </th>


                        <th width="180">

                            เลขมิเตอร์ครั้งก่อน

                        </th>


                        <th width="300">

                            เลขมิเตอร์ครั้งปัจจุบัน

                        </th>


                        <th width="120">

                            ปริมาณใช้น้ำ

                        </th>


                        <th width="150">

                            สถานะ

                        </th>


                        <th width="120">

                            จัดการ

                        </th>

                    </tr>

                </thead>


                <tbody>

                    ${rows}

                </tbody>

            </table>

        </div>

    `;

}