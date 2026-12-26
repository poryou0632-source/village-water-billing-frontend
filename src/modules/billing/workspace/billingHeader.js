
// src/modules/billing/workspace/billingHeader.js

export function renderBillingHeader(state) {

    const selectedMonth =
        state.monthFilter ||
        state.months?.[0] ||
        "";

    return `

        <div class="workspace-header">

            <div class="workspace-header-left">
            </div>

            <div class="workspace-header-right">

                <button
                    class="btn btn-primary"
                    id="btnExportPDF"
                    type="button"
                    data-month="${selectedMonth}"
                >
                    📄 พิมพ์บิลทั้งหมด
                </button>

            </div>

        </div>

    `;

}
