// src/modules/meter/workspace/workspaceProgress.js
import { formatBillingMonth } from "../../../utils/formatter";
export function renderWorkspaceProgress(state) {

    const readings = state.readings || [];

    const total = readings.length;

    const completed =
        readings.filter(
            r => r.Status === "Verified"
        ).length;

    const remaining =
        total - completed;

    const percent =
        total > 0
            ? Math.round(
                (completed / total) * 100
            )
            : 0;

    return `

<div class="card workspace-progress">

    <div class="progress-header">

        <div>

            <h3>

                ความคืบหน้าการจดมิเตอร์

            </h3>

            <p>

                ประจำเดือน ${
                    state.monthFilter
                        ? formatBillingMonth(state.monthFilter)
                        : "-"
                }

            </p>
        </div>

        <div class="progress-percent">

            ${percent}%

        </div>

    </div>

    <div class="progress">

        <div
            class="progress-bar"
            style="width:${percent}%">
        </div>

    </div>

    <div class="progress-footer">

        <span>

            ✅ บันทึกแล้ว
            <strong>${completed}</strong>
            ราย

        </span>

        <span>

            ⏳ คงเหลือ
            <strong>${remaining}</strong>
            ราย

        </span>

        <span>

            👥 ทั้งหมด
            <strong>${total}</strong>
            ราย

        </span>

    </div>

</div>

`;

}