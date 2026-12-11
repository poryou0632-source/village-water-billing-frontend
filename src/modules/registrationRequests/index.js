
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

    // =====================================
    // Initial HTML
    // =====================================

    content.innerHTML = `
        <section class="registration-requests-page">

            <div class="page-header">
                <div>
                    <h2>คำขอสมัครสมาชิก</h2>
                    <p>
                        ตรวจสอบและพิจารณาคำขอสมัครสมาชิก Resident
                    </p>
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

            <div
                id="registration-requests-list"
                class="registration-requests-list"
            >
                <div class="registration-loading">
                    กำลังโหลดข้อมูล...
                </div>
            </div>

            <div id="registration-detail"></div>

        </section>
    `;

    // =====================================
    // DOM Elements
    // =====================================

    const requestsList = content.querySelector(
        "#registration-requests-list"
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

    // =====================================
    // Message
    // =====================================

    function showMessage(message, type = "info") {
        messageElement.innerHTML = `
            <div class="registration-message ${type}">
                ${escapeHtml(message)}
            </div>
        `;
    }

    // =====================================
    // Format Date
    // =====================================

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

    // =====================================
    // Render Registration Cards
    // =====================================

    function renderRequests() {
        countElement.textContent = requests.length;

        // ไม่มีคำขอ
        if (requests.length === 0) {
            requestsList.innerHTML = `
                <div class="registration-empty">

                    <div class="registration-empty-icon">
                        📋
                    </div>

                    <h3>ไม่มีคำขอสมัครสมาชิก</h3>

                    <p>
                        ขณะนี้ไม่มีคำขอที่รอการอนุมัติ
                    </p>

                </div>
            `;

            return;
        }

        // แสดงการ์ด
        requestsList.innerHTML = requests.map(request => {

            const requestId = escapeHtml(
                request.RequestID
            );

            return `
                <article class="registration-card">

                    <!-- Card Header -->

                    <div class="registration-card-header">

                        <div class="registration-request-id">
                            <span>รหัสคำขอ</span>

                            <strong>
                                ${requestId}
                            </strong>
                        </div>

                        <span class="registration-status pending">
                            รออนุมัติ
                        </span>

                    </div>

                    <!-- Card Body -->

                    <div class="registration-card-body">

                        <div class="registration-card-name">

                            <span>ชื่อผู้ใช้น้ำ</span>

                            <strong>
                                ${escapeHtml(
                                    request.CustomerName || "-"
                                )}
                            </strong>

                        </div>

                        <div class="registration-card-grid">

                            <div class="registration-card-field">
                                <span>รหัสผู้ใช้น้ำ</span>

                                <strong>
                                    ${escapeHtml(
                                        request.CustomerCode || "-"
                                    )}
                                </strong>
                            </div>

                            <div class="registration-card-field">
                                <span>บ้านเลขที่</span>

                                <strong>
                                    ${escapeHtml(
                                        request.HouseNo || "-"
                                    )}
                                </strong>
                            </div>

                            <div class="registration-card-field">
                                <span>เบอร์โทรศัพท์</span>

                                <strong>
                                    ${escapeHtml(
                                        request.Phone || "-"
                                    )}
                                </strong>
                            </div>

                            <div class="registration-card-field">
                                <span>Username</span>

                                <strong>
                                    ${escapeHtml(
                                        request.Username || "-"
                                    )}
                                </strong>
                            </div>

                        </div>

                        <div class="registration-card-date">
                            วันที่สมัคร:
                            ${escapeHtml(
                                formatDate(request.CreatedAt)
                            )}
                        </div>

                    </div>

                    <!-- Card Actions -->

                    <div class="registration-card-actions">

                        <button
                            type="button"
                            class="registration-detail-btn"
                            data-action="detail"
                            data-id="${requestId}"
                        >
                            ดูรายละเอียด
                        </button>

                        <button
                            type="button"
                            class="registration-approve-btn"
                            data-action="approve"
                            data-id="${requestId}"
                        >
                            อนุมัติ
                        </button>

                        <button
                            type="button"
                            class="registration-reject-btn"
                            data-action="reject"
                            data-id="${requestId}"
                        >
                            ปฏิเสธ
                        </button>

                    </div>

                </article>
            `;
        }).join("");
    }

    // =====================================
    // Load Registration Requests
    // =====================================

    async function loadRequests() {
        if (isLoading) return;

        isLoading = true;

        requestsList.innerHTML = `
            <div class="registration-loading">
                กำลังโหลดข้อมูล...
            </div>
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

            requestsList.innerHTML = `
                <div class="registration-empty">
                    ไม่สามารถโหลดข้อมูลได้
                </div>
            `;

            showMessage(
                error.message ||
                "เกิดข้อผิดพลาดในการโหลดข้อมูล",
                "error"
            );

        } finally {
            isLoading = false;
        }
    }

    // =====================================
    // Show Request Detail
    // =====================================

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

                        <h3>
                            รายละเอียดคำขอสมัครสมาชิก
                        </h3>

                        <button
                            type="button"
                            data-action="close-detail"
                        >
                            ปิด
                        </button>

                    </div>

                    <div class="registration-detail-grid">

                        <p>
                            <strong>รหัสคำขอ:</strong>
                            ${escapeHtml(request.RequestID)}
                        </p>

                        <p>
                            <strong>รหัสผู้ใช้น้ำ:</strong>
                            ${escapeHtml(request.CustomerCode || "-")}
                        </p>

                        <p>
                            <strong>ชื่อผู้ใช้น้ำ:</strong>
                            ${escapeHtml(request.CustomerName || "-")}
                        </p>

                        <p>
                            <strong>บ้านเลขที่:</strong>
                            ${escapeHtml(request.HouseNo || "-")}
                        </p>

                        <p>
                            <strong>เบอร์โทรศัพท์:</strong>
                            ${escapeHtml(request.Phone || "-")}
                        </p>

                        <p>
                            <strong>Username:</strong>
                            ${escapeHtml(request.Username || "-")}
                        </p>

                        <p>
                            <strong>สถานะ:</strong>
                            ${escapeHtml(request.Status || "-")}
                        </p>

                        <p>
                            <strong>วันที่สมัคร:</strong>
                            ${escapeHtml(formatDate(request.CreatedAt))}
                        </p>

                        <p>
                            <strong>วันที่พิจารณา:</strong>
                            ${escapeHtml(formatDate(request.ReviewedAt))}
                        </p>

                        <p>
                            <strong>หมายเหตุ:</strong>
                            ${escapeHtml(request.ReviewRemark || "-")}
                        </p>

                    </div>

                </div>
            `;

            detailElement.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        } catch (error) {

            showMessage(
                error.message ||
                "ไม่สามารถโหลดรายละเอียดได้",
                "error"
            );
        }
    }

    // =====================================
    // Approve / Reject Request
    // =====================================

    async function handleReview(requestId, decision) {

        const actionText =
            decision === "Approved"
                ? "อนุมัติ"
                : "ปฏิเสธ";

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
                error.message ||
                "ไม่สามารถดำเนินการได้",
                "error"
            );
        }
    }

    // =====================================
    // Click Events
    // =====================================

    function handleClick(event) {

        const button = event.target.closest("[data-action]");

        if (!button || !content.contains(button)) return;

        const action = button.dataset.action;
        const requestId = button.dataset.id;

        if (action === "refresh") {
            loadRequests();
            return;
        }

        if (action === "detail") {
            showDetail(requestId);
            return;
        }

        if (action === "approve") {
            handleReview(requestId, "Approved");
            return;
        }

        if (action === "reject") {
            handleReview(requestId, "Rejected");
            return;
        }

        if (action === "close-detail") {
            detailElement.innerHTML = "";
        }
    }

    // =====================================
    // Initialize
    // =====================================

    content.addEventListener("click", handleClick);

    loadRequests();

    // =====================================
    // Cleanup
    // =====================================

    return () => {
        content.removeEventListener("click", handleClick);
        content.innerHTML = "";
    };
}
