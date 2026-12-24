
// src/modules/billing/workspace/billingToolbar.js

import { formatBillingMonth } from "../../../utils/formatter.js";

export function renderBillingToolbar(state) {

    const selectedMonth =
        state.monthFilter ||
        state.months?.[0] ||
        "";

    const monthOptions =
        (state.months ?? [])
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

    const selectedStatus =
        state.statusFilter || "all";

    return `

        <div class="card workspace-toolbar">

            <div class="toolbar-left">

                <input
                    id="billingSearch"
                    class="search-input"
                    type="text"
                    value="${state.searchTerm ?? ""}"
                    placeholder="ค้นหาชื่อผู้ใช้น้ำ หรือรหัสผู้ใช้น้ำ..."
                    autocomplete="off"
                >

                <select
                    id="billingMonth"
                    class="toolbar-select"
                >
                    ${monthOptions}
                </select>

                <select
                    id="billingStatus"
                    class="toolbar-select"
                >

                    <option value="all"
                        ${selectedStatus === "all" ? "selected" : ""}>
                        ทุกสถานะ
                    </option>

                    <option value="Unpaid"
                        ${selectedStatus === "Unpaid" ? "selected" : ""}>
                        ยังไม่ชำระ
                    </option>

                    <option value="PendingVerification"
                        ${selectedStatus === "PendingVerification" ? "selected" : ""}>
                        รอตรวจสอบ
                    </option>

                    <option value="Paid"
                        ${selectedStatus === "Paid" ? "selected" : ""}>
                        ชำระแล้ว
                    </option>

                    <option value="Overdue"
                        ${selectedStatus === "Overdue" ? "selected" : ""}>
                        ค้างชำระ
                    </option>

                </select>

            </div>

        </div>

    `;

}
