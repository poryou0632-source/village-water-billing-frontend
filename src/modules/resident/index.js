
// src/modules/resident/index.js

import { fetchResidentDashboard } from "../../api/residentApi.js";
import { toast } from "../../js/ui/toast.js";
import { renderResidentDashboard } from "./residentDashboard.js";

export function mountResidentModule(root) {
    let isMounted = true;

    root.innerHTML = `
        <div class="card" style="
            padding: 32px 20px;
            border-radius: 16px;
            text-align: center;
        ">
            <div class="loading-row" style="
                display: flex;
                justify-content: center;
                margin-bottom: 14px;
            ">
                <div class="spinner"></div>
            </div>

            <p style="
                margin: 0;
                color: var(--muted);
                font-size: 0.9rem;
            ">
                กำลังโหลดข้อมูลภาพรวม...
            </p>
        </div>
    `;

    async function loadDashboard() {
        try {
            const response = await fetchResidentDashboard();

            if (!isMounted) return;

            renderResidentDashboard(root, response);

        } catch (error) {
            if (!isMounted) return;

            root.innerHTML = `
                <div class="card" style="
                    padding: 24px 20px;
                    border-radius: 16px;
                    text-align: center;
                ">
                    <div aria-hidden="true" style="
                        width: 52px;
                        height: 52px;
                        margin: 0 auto 14px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        border-radius: 50%;
                        background: var(--danger-bg, #fef2f2);
                        color: var(--danger, #dc2626);
                        font-size: 1.5rem;
                        font-weight: 700;
                    ">
                        !
                    </div>

                    <h3 style="
                        margin: 0 0 8px;
                        font-size: 1.05rem;
                    ">
                        ไม่สามารถโหลดข้อมูลได้
                    </h3>

                    <p
                        id="residentDashboardError"
                        style="
                            margin: 0 0 20px;
                            color: var(--muted);
                            font-size: 0.88rem;
                            line-height: 1.6;
                            overflow-wrap: anywhere;
                        "
                    >
                        เกิดข้อผิดพลาดในการโหลดข้อมูล
                    </p>

                    <button
                        class="btn btn-primary"
                        id="retryResidentDashboard"
                        type="button"
                    >
                        ลองอีกครั้ง
                    </button>
                </div>
            `;

            const errorMessage = root.querySelector(
                "#residentDashboardError"
            );

            if (errorMessage) {
                errorMessage.textContent =
                    error?.message || "เกิดข้อผิดพลาดในการโหลดข้อมูล";
            }

            root.querySelector("#retryResidentDashboard")
                ?.addEventListener("click", loadDashboard);

            toast.error(
                error?.message || "ไม่สามารถโหลด Dashboard ได้"
            );
        }
    }

    loadDashboard();

    return () => {
        isMounted = false;
    };
}
