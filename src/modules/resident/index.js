// src/modules/resident/index.js

import { fetchResidentDashboard } from "../../api/residentApi.js";
import { toast } from "../../js/ui/toast.js";
import { renderResidentDashboard } from "./residentDashboard.js";

export function mountResidentModule(root) {

    let isMounted = true;

    root.innerHTML = `
        <div class="module-header">
            <div>
                <h2>ภาพรวมลูกบ้าน</h2>
                <p>กำลังโหลดข้อมูล...</p>
            </div>
        </div>

        <div class="loading-row">
            <div class="spinner"></div>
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
                <div class="module-header">
                    <div>
                        <h2>ภาพรวมการใช้น้ำของฉัน</h2>
                        <p>ไม่สามารถโหลดข้อมูลได้</p>
                    </div>
                </div>

                <div class="card" style="padding:20px;">
                    <p style="color:var(--danger);">
                        ${error.message || "เกิดข้อผิดพลาดในการโหลดข้อมูล"}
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

            root.querySelector("#retryResidentDashboard")
                ?.addEventListener("click", loadDashboard);

            toast.error(
                error.message || "ไม่สามารถโหลด Dashboard ได้"
            );
        }
    }

    loadDashboard();

    return () => {
        isMounted = false;
    };
}