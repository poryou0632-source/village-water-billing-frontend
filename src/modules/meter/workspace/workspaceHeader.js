import { formatBillingMonth } from "../../../utils/formatter";

const FIRST_LIVE_MONTH = "2026-10";

export function renderWorkspaceHeader(state) {

    const selectedMonth =
        state.monthFilter ||
        FIRST_LIVE_MONTH;

    const monthLabel =
        formatBillingMonth(selectedMonth);


    return `

        <div class="module-header">

            <div>

                <h2>
                    Monthly Meter Reading Workspace
                </h2>

                <p>
                    Record monthly water meter readings and prepare billing.
                </p>

            </div>


            <div class="workspace-actions">

                <button
                    class="btn btn-outline"
                    id="changeMonthBtn"
                    type="button"
                >
                    📅 ${monthLabel}
                </button>


                <button
                    class="btn btn-primary"
                    id="generateMonthBtn"
                    type="button"
                >
                    ➕ สร้างเดือนใหม่
                </button>


                ${
                    selectedMonth !== FIRST_LIVE_MONTH
                        ? `
                            <button
                                class="btn btn-success"
                                id="generateBillBtn"
                                type="button"
                            >
                                🧾 Generate Bills
                            </button>
                        `
                        : ""
                }

            </div>

        </div>

    `;
}