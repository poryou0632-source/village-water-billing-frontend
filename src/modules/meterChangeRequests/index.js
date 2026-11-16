import { escapeHtml } from "../../utils/formatter.js";
import {
    fetchMeterChangeRequests,
    reviewMeterChangeRequest
} from "../../api/meterApi.js";
import { openModal, closeModal } from "../../js/ui/modal.js";
import { toast } from "../../js/ui/toast.js";
import "./meterChangeRequests.css";

const STATUS_LABELS = {
    Pending: "รอตรวจสอบ",
    Approved: "อนุมัติแล้ว",
    Rejected: "ไม่อนุมัติ"
};

export function mountMeterChangeRequestsModule(root) {
    let currentStatus = "Pending";
    let requests = [];

    function render() {
        root.innerHTML = `
            <section class="meter-requests-page">
                <header class="module-header">
                    <div>
                        <h2>คำร้องเปลี่ยน/แก้ไขมิเตอร์</h2>
                        <p>ตรวจสอบคำร้องก่อนปรับเลขมิเตอร์ในรายการบันทึก</p>
                    </div>

                    <select
                        class="meter-requests-filter"
                        aria-label="กรองสถานะคำร้อง"
                    >
                        <option
                            value="Pending"
                            ${currentStatus === "Pending" ? "selected" : ""}
                        >
                            รอตรวจสอบ
                        </option>
                        <option
                            value="all"
                            ${currentStatus === "all" ? "selected" : ""}
                        >
                            ทั้งหมด
                        </option>
                    </select>
                </header>

                <div class="meter-requests-list">
                    ${renderRequests()}
                </div>
            </section>
        `;

        root
            .querySelector(".meter-requests-filter")
            ?.addEventListener("change", event => {
                currentStatus = event.target.value;
                load();
            });
    }

    function renderRequests() {
        if (!requests.length) {
            return `
                <div class="card meter-requests-empty">
                    ไม่มีคำร้อง${currentStatus === "Pending" ? "ที่รอตรวจสอบ" : ""}
                </div>
            `;
        }

        return requests.map(request => `
            <article class="card meter-request-card">
                <div class="meter-request-card-heading">
                    <div>
                        <span class="meter-request-status ${String(request.Status).toLowerCase()}">
                            ${escapeHtml(STATUS_LABELS[request.Status] || request.Status)}
                        </span>
                        <h3>${escapeHtml(request.Subject)}</h3>
                    </div>

                    <strong class="meter-request-reading">
                        ${escapeHtml(request.PreviousReading ?? "-")}
                        → ${escapeHtml(request.RequestedReading)}
                    </strong>
                </div>

                <div class="meter-request-customer">
                    ${escapeHtml(request.CustomerCode || "")}
                    · ${escapeHtml(request.CustomerName || "ไม่ระบุชื่อ")}
                    · บ้าน ${escapeHtml(request.HouseNo || "-")}
                    · มิเตอร์ ${escapeHtml(request.MeterNo || "-")}
                </div>

                <p class="meter-request-reason">
                    ${escapeHtml(request.Reason)}
                </p>

                <div class="meter-request-meta">
                    ผู้ยื่น: ${escapeHtml(request.RequesterName)}
                    · ${escapeHtml(new Date(request.CreatedAt).toLocaleString("th-TH"))}
                </div>

                ${request.Status === "Pending" ? `
                    <div class="meter-request-actions">
                        <button
                            class="btn btn-primary"
                            type="button"
                            data-request-review="Approved"
                            data-id="${escapeHtml(request.RequestID)}"
                        >
                            อนุมัติคำร้อง
                        </button>

                        <button
                            class="btn btn-danger"
                            type="button"
                            data-request-review="Rejected"
                            data-id="${escapeHtml(request.RequestID)}"
                        >
                            ปฏิเสธ
                        </button>
                    </div>
                ` : `
                    <div class="meter-request-meta">
                        ผู้ตรวจ: ${escapeHtml(request.ReviewerName || "-")}
                        ${request.ReviewNote
                            ? ` · หมายเหตุ: ${escapeHtml(request.ReviewNote)}`
                            : ""}
                    </div>
                `}
            </article>
        `).join("");
    }

    async function load() {
        const list = root.querySelector(".meter-requests-list");

        if (list) {
            list.innerHTML = `
                <div class="card meter-requests-empty">
                    กำลังโหลดคำร้อง…
                </div>
            `;
        }

        try {
            const result = await fetchMeterChangeRequests(currentStatus);
            requests = result.data || [];
            render();
        } catch (error) {
            if (list) {
                list.innerHTML = `
                    <div class="card meter-requests-empty error">
                        ${escapeHtml(error.message || "โหลดคำร้องไม่สำเร็จ")}
                    </div>
                `;
            }
        }
    }

    function handleClick(event) {
        const button = event.target.closest("[data-request-review]");
        if (!button) return;

        const request = requests.find(
            item => String(item.RequestID) === button.dataset.id
        );
        if (!request) return;

        const decision = button.dataset.requestReview;
        const decisionLabel = decision === "Approved" ? "อนุมัติ" : "ปฏิเสธ";

        openModal({
            title: `${decisionLabel}คำร้อง`,
            bodyHtml: `
                <div class="meter-request-form">
                    <p>
                        คำร้องของ ${escapeHtml(request.CustomerName)}
                        เลขที่ ${escapeHtml(request.RequestedReading)}
                    </p>

                    <label class="form-field">
                        <span>ชื่อเจ้าหน้าที่ผู้ตรวจ</span>
                        <input
                            id="requestReviewerName"
                            type="text"
                            maxlength="120"
                            required
                        >
                    </label>

                    <label class="form-field">
                        <span>หมายเหตุ (ไม่บังคับ)</span>
                        <textarea id="requestReviewNote" rows="3"></textarea>
                    </label>
                </div>
            `,
            buttons: [
                {
                    label: "ยกเลิก",
                    className: "btn-outline"
                },
                {
                    label: `ยืนยัน${decisionLabel}`,
                    className: decision === "Approved"
                        ? "btn-primary"
                        : "btn-danger",
                    closeOnClick: false,
                    onClick: async () => {
                        const reviewer = document
                            .getElementById("requestReviewerName")
                            ?.value.trim();

                        const note = document
                            .getElementById("requestReviewNote")
                            ?.value.trim();

                        if (!reviewer) {
                            toast.warning("กรุณากรอกชื่อเจ้าหน้าที่ผู้ตรวจ");
                            return;
                        }

                        try {
                            await reviewMeterChangeRequest(request.RequestID, {
                                Decision: decision,
                                ReviewerName: reviewer,
                                ReviewNote: note
                            });

                            closeModal();
                            toast.success(`บันทึกผล${decisionLabel}แล้ว`);
                            await load();
                        } catch (error) {
                            toast.error(
                                error.message || "บันทึกผลการตรวจไม่สำเร็จ"
                            );
                        }
                    }
                }
            ]
        });
    }

    root.addEventListener("click", handleClick);
    render();
    load();

    return () => {
        root.removeEventListener("click", handleClick);
    };
}