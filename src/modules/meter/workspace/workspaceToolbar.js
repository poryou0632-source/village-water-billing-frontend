// src/modules/meter/workspace/workspaceToolbar.js

import { formatBillingMonth } from "../../../utils/formatter";

const FIRST_LIVE_MONTH = "2026-10";

export function renderWorkspaceToolbar(state) {

    // =====================================================
    // เดือนปัจจุบัน
    // ตุลาคม 2569 = เดือนแรกของระบบจริง
    // =====================================================

    const selectedMonth =
        state.monthFilter ||
        FIRST_LIVE_MONTH;


    // =====================================================
    // สร้างรายการเดือน
    // =====================================================

    const months =
        state.months?.length
            ? state.months
            : [FIRST_LIVE_MONTH];


    const monthOptions =
        months
            .map(month => {

                const label =
                    formatBillingMonth(month);

                return `
                    <option
                        value="${month}"
                        ${month === selectedMonth ? "selected" : ""}
                    >
                        ${label}
                    </option>
                `;

            })
            .join("");


    // =====================================================
    // Status Filter
    //
    // Database จริง:
    // Pending
    // Verified
    // Rejected
    // Historical
    //
    // หน้า Live Meter Reading จะเน้น
    // Pending / Verified / Rejected
    // =====================================================

    const selectedStatus =
        state.statusFilter || "all";


    return `

        <div class="card workspace-toolbar">

            <!-- ================================
                 Search
                 ================================= -->

            <div class="toolbar-left">

                <input
                    id="meterSearch"
                    class="search-input"
                    type="text"
                    value="${state.searchTerm ?? ""}"
                    placeholder="🔍 ค้นหารหัสลูกบ้าน ชื่อลูกบ้าน หรือบ้านเลขที่..."
                    autocomplete="off"
                >

            </div>


            <!-- ================================
                 Filters
                 ================================= -->

            <div class="toolbar-right">

                <!-- Month -->

                <select
                    id="monthFilter"
                    aria-label="เลือกเดือน"
                >

                    ${monthOptions}

                </select>


                <!-- Status -->

                <select
                    id="statusFilter"
                    aria-label="เลือกสถานะ"
                >

                    <option
                        value="all"
                        ${selectedStatus === "all" ? "selected" : ""}
                    >
                        ทั้งหมด
                    </option>


                    <option
                        value="Pending"
                        ${selectedStatus === "Pending" ? "selected" : ""}
                    >
                        ⏳ รอดำเนินการ
                    </option>


                    <option
                        value="Verified"
                        ${selectedStatus === "Verified" ? "selected" : ""}
                    >
                        ✓ ยืนยันแล้ว
                    </option>


                    <option
                        value="Rejected"
                        ${selectedStatus === "Rejected" ? "selected" : ""}
                    >
                        ✕ ไม่ผ่านการตรวจสอบ
                    </option>

                </select>


                <!-- Pending Only -->

                <label class="checkbox-inline">

                    <input
                        type="checkbox"
                        id="pendingOnly"
                        ${state.pendingOnly ? "checked" : ""}
                    >

                    รอดำเนินการเท่านั้น

                </label>

            </div>

        </div>

    `;

}