
/**
 * src/modules/registrationRequests/index.js
 * หน้าจัดการคำขอสมัครสมาชิก Resident สำหรับ Admin
 */

import { escapeHtml } from "../../utils/formatter.js";
import {
    fetchRegistrationRequests,
    fetchRegistrationRequestById,
    reviewRegistrationRequest
} from "../../api/registrationRequestApi.js";

import "./registrationRequests.css";

export function mountRegistrationRequestsModule(content) {
    let requests = [];
    let isLoading = false;

    content.innerHTML = `
        <section class="registration-requests-page">
            <div class="page-header">
                <div>
                    <h2>คำขอสมัครสมาชิก</h2>
                    <p>ตรวจสอบและพิจารณาคำขอสมัครสมาชิก Resident</p>
                </div>

                <button
                    type="button"
                    class="registration-refresh-btn"
                    data-action="refresh"
                >
                    ↻ รีเฟรชข้อมูล
                </button>
            </div>

            <div class="registration-summary">
                <div class="registration-summary-card">
                    <span>คำขอที่รออนุมัติ</span>
                    <strong id="registration-pending-count">0</strong>
                </div>
            </div>

            <div id="registration-message"></div>

            <div class="registration-table-container">
                <table class="registration-table">
                    <thead>
                        <tr>
                            <th>รหัสคำขอ</th>
                            <th>รหัสผู้ใช้น้ำ</th>
                            <th>ชื่อผู้ใช้น้ำ</th>
                            <th>บ้านเลขที่</th>
                            <th>เบอร์โทรศัพท์</th>
                            <th>Username</th>
                            <th>วันที่สมัคร</th>
                            <th>รายละเอียด</th>
                            <th>การดำเนินการ</th>
                        </tr>
                    </thead>

                    <tbody id="registration-requests-body">
                        <tr>
                            <td colspan="9">กำลังโหลดข้อมูล...</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div id="registration-detail"></div>
        </section>
    `;

    const tbody = content.querySelector(
        "#registration-requests-body"
    );

    const countElement = content.querySelector(
        "#registration-pending-count"
    );

    const messageElement = content.querySelector(
        "#registration-message"
    );

    const detailElement = content.querySelector(
        "#registration-detail"
    );

    function showMessage(message, type = "info") {
        messageElement.innerHTML = `
            <div class="registration-message ${type}">
                ${escapeHtml(message)}
            </div>
        `;
    }

    function formatDate(value) {
        if (!value) return "-";

        // MySQL DATETIME string ให้ถือว่าเป็น UTC
        const utcValue =
            typeof value === "string" &&
            !value.endsWith("Z") &&
            !/[+-]\d{2}:\d{2}$/.test(value)
                ? value.replace(" ", "T") + "Z"
                : value;

        const date = new Date(utcValue);

        if (Number.isNaN(date.getTime())) return "-";

        return new Intl.DateTimeFormat("th-TH", {
            timeZone: "Asia/Bangkok",
            day: "numeric",
            month: "numeric",
            year: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        }).format(date);
    }

    function renderRequests() {
        countElement.textContent = requests.length;

        if (requests.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="registration-empty">
                        ไม่มีคำขอสมัครสมาชิกที่รออนุมัติ
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = requests.map(request => `
            <tr>
                <td>${escapeHtml(request.RequestID)}</td>
                <td>${escapeHtml(request.CustomerCode || "-")}</td>
                <td>${escapeHtml(request.CustomerName || "-")}</td>
                <td>${escapeHtml(request.HouseNo || "-")}</td>
                <td>${escapeHtml(request.Phone || "-")}</td>
                <td>${escapeHtml(request.Username || "-")}</td>
                <td>${escapeHtml(formatDate(request.CreatedAt))}</td>

                <td>
                    <button
                        type="button"
                        class="registration-detail-btn"
                        data-action="detail"
                        data-id="${escapeHtml(request.RequestID)}"
                    >
                        ดูรายละเอียด
                    </button>
                </td>

                <td>
                    <div class="registration-actions">
                        <button
                            type="button"
                            class="registration-approve-btn"
                            data-action="approve"
                            data-id="${escapeHtml(request.RequestID)}"
                        >
                            อนุมัติ
                        </button>

                        <button
                            type="button"
                            class="registration-reject-btn"
                            data-action="reject"
                            data-id="${escapeHtml(request.RequestID)}"
                        >
                            ปฏิเสธ
                        </button>
                    </div>
                </td>
            </tr>
        `).join("");
    }

    async function loadRequests() {
        if (isLoading) return;

        isLoading = true;
        tbody.innerHTML = `
            <tr>
                <td colspan="9">กำลังโหลดข้อมูล...</td>
            </tr>
        `;

        try {
            const result = await fetchRegistrationRequests();

            requests = Array.isArray(result?.requests)
                ? result.requests
                : [];

            renderRequests();
            messageElement.innerHTML = "";
        } catch (error) {
            requests = [];
            countElement.textContent = "0";

            tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="registration-empty">
                        ไม่สามารถโหลดข้อมูลได้
                    </td>
                </tr>
            `;

            showMessage(
                error.message || "เกิดข้อผิดพลาดในการโหลดข้อมูล",
                "error"
            );
        } finally {
            isLoading = false;
        }
    }

    async function showDetail(requestId) {
        try {
            const result =
                await fetchRegistrationRequestById(requestId);

            const request = result?.request;

            if (!request) {
                throw new Error("ไม่พบข้อมูลคำขอ");
            }

            detailElement.innerHTML = `
                <div class="registration-detail-panel">
                    <div class="registration-detail-header">
                        <h3>รายละเอียดคำขอสมัครสมาชิก</h3>

                        <button
                            type="button"
                            data-action="close-detail"
                        >
                            ปิด
                        </button>
                    </div>

                    <div class="registration-detail-grid">
                        <p><strong>รหัสคำขอ:</strong>
                            ${escapeHtml(request.RequestID)}</p>

                        <p><strong>รหัสผู้ใช้น้ำ:</strong>
                            ${escapeHtml(request.CustomerCode || "-")}</p>

                        <p><strong>ชื่อผู้ใช้น้ำ:</strong>
                            ${escapeHtml(request.CustomerName || "-")}</p>

                        <p><strong>บ้านเลขที่:</strong>
                            ${escapeHtml(request.HouseNo || "-")}</p>

                        <p><strong>เบอร์โทรศัพท์:</strong>
                            ${escapeHtml(request.Phone || "-")}</p>

                        <p><strong>Username:</strong>
                            ${escapeHtml(request.Username || "-")}</p>

                        <p><strong>สถานะ:</strong>
                            ${escapeHtml(request.Status || "-")}</p>

                        <p><strong>วันที่สมัคร:</strong>
                            ${escapeHtml(formatDate(request.CreatedAt))}</p>

                        <p><strong>วันที่พิจารณา:</strong>
                            ${escapeHtml(formatDate(request.ReviewedAt))}</p>

                        <p><strong>หมายเหตุ:</strong>
                            ${escapeHtml(request.ReviewRemark || "-")}</p>
                    </div>
                </div>
            `;

            detailElement.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        } catch (error) {
            showMessage(
                error.message || "ไม่สามารถโหลดรายละเอียดได้",
                "error"
            );
        }
    }

    async function handleReview(requestId, decision) {
        const actionText =
            decision === "Approved" ? "อนุมัติ" : "ปฏิเสธ";

        const confirmed = window.confirm(
            `คุณต้องการ${actionText}คำขอสมัครสมาชิกนี้หรือไม่?`
        );

        if (!confirmed) return;

        const remark = window.prompt(
            "ระบุหมายเหตุ (ไม่บังคับ)",
            ""
        );

        if (remark === null) return;

        try {
            await reviewRegistrationRequest(
                requestId,
                decision,
                remark
            );

            showMessage(
                `ดำเนินการ${actionText}คำขอเรียบร้อยแล้ว`,
                "success"
            );

            detailElement.innerHTML = "";

            await loadRequests();

        } catch (error) {
            showMessage(
                error.message || "ไม่สามารถดำเนินการได้",
                "error"
            );
        }
    }

    function handleClick(event) {
        const button = event.target.closest("[data-action]");

        if (!button || !content.contains(button)) return;

        const action = button.dataset.action;
        const requestId = button.dataset.id;

        if (action === "refresh") {
            loadRequests();
        }

        if (action === "detail") {
            showDetail(requestId);
        }

        if (action === "approve") {
            handleReview(requestId, "Approved");
        }

        if (action === "reject") {
            handleReview(requestId, "Rejected");
        }

        if (action === "close-detail") {
            detailElement.innerHTML = "";
        }
    }

    content.addEventListener("click", handleClick);

    loadRequests();

    return () => {
        content.removeEventListener("click", handleClick);
        content.innerHTML = "";
    };
}
