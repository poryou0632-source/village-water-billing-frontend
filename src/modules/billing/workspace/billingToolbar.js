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

    return `

        <div class="card workspace-toolbar">

            <div class="toolbar-left">

                <input
                    id="billingSearch"
                    class="search-input"
                    type="text"
                    value="${state.searchTerm ?? ""}"
                    placeholder="🔍 ค้นหาชื่อผู้ใช้น้ำ รหัส หรือบ้านเลขที่..."
                    autocomplete="off"
                >

            </div>

            <div class="toolbar-right">

                <select id="billingMonth">

                    ${monthOptions}

                </select>

                <select id="billingStatus">

                    <option
                        value="all"
                        ${state.statusFilter === "all"
                            ? "selected"
                            : ""}
                    >
                        ทุกสถานะ
                    </option>

                    <option
                        value="Unpaid"
                        ${state.statusFilter === "Unpaid"
                            ? "selected"
                            : ""}
                    >
                        ยังไม่ชำระ
                    </option>

                    <option
                        value="Paid"
                        ${state.statusFilter === "Paid"
                            ? "selected"
                            : ""}
                    >
                        ชำระแล้ว
                    </option>

                    <option
                        value="Overdue"
                        ${state.statusFilter === "Overdue"
                            ? "selected"
                            : ""}
                    >
                        ค้างชำระ
                    </option>

                </select>

            </div>

        </div>

    `;

}