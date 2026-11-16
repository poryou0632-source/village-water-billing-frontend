// src/modules/billing/workspace/billingHeader.js

export function renderBillingHeader(state) {

    const selectedMonth =
        state.monthFilter ||
        state.months?.[0] ||
        "";

    return `

        <div class="workspace-header">

            <div class="workspace-header-left">

                <h2>
                    💳 การออกใบแจ้งหนี้ค่าน้ำ
                </h2>

                <p>
                    สร้างและจัดการใบแจ้งหนี้ประจำเดือน
                </p>

            </div>

            <div class="workspace-header-right">

                <button
                    class="btn btn-primary"
                    id="btnGenerateBills"
                    type="button"
                >
                    ⚡ สร้างใบแจ้งหนี้
                </button>

                <button
                    class="btn btn-success"
                    id="btnExportPDF"
                    type="button"
                    data-month="${selectedMonth}"
                >
                    📄 Export PDF
                </button>

                <button
                    class="btn btn-outline"
                    id="btnExportExcel"
                    type="button"
                >
                    📊 Export Excel
                </button>

            </div>

        </div>

    `;

}