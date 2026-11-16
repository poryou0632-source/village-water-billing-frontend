import {
    fetchPendingVerifications,
    verifyMeterReading,
    fetchVerificationImage
} from "../../api/verificationApi.js";

import "./verification.css";

export function mountVerificationModule(container) {
    let cancelled = false;
    let pendingItems = [];
    let loading = true;
    let errorMessage = "";
    let imageUrls = new Map();
    let imageLoading = new Set();
    let imageErrors = new Map();
    let imageRequests = new Map();

    container.innerHTML = `
        <section class="verification-page">
            <div class="verification-header">
                <div>
                    <h2>ตรวจสอบค่ามิเตอร์ด้วย AI</h2>
                    <p>
                        ตรวจสอบภาพมิเตอร์ ผลการอ่านจาก AI
                        และยืนยันค่ามิเตอร์ที่ถูกต้อง
                    </p>
                </div>

                <button
                    type="button"
                    id="refreshVerification"
                >
                    รีเฟรชรายการ
                </button>
            </div>

            <div
                class="verification-summary"
                id="verificationSummary"
            >
                กำลังโหลดรายการ...
            </div>

            <div
                id="verificationMessage"
                role="status"
                aria-live="polite"
            ></div>

            <div id="verificationList"></div>
        </section>
    `;

    const list = container.querySelector("#verificationList");
    const summary = container.querySelector("#verificationSummary");
    const message = container.querySelector("#verificationMessage");
    const refreshButton = container.querySelector(
        "#refreshVerification"
    );

    function escapeHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function formatDate(value) {
        if (!value) return "-";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value);
        }

        return date.toLocaleString("th-TH", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    function revokeImageUrl(attemptId) {
        const url = imageUrls.get(String(attemptId));

        if (url) {
            URL.revokeObjectURL(url);
            imageUrls.delete(String(attemptId));
        }
    }

    function clearImageUrls() {
        for (const url of imageUrls.values()) {
            URL.revokeObjectURL(url);
        }

        imageUrls.clear();
        imageLoading.clear();
        imageErrors.clear();
        imageRequests.clear();
    }

    function renderImage(item) {
        const attemptId = String(item.AttemptID);
        const fileId = String(
            item.GoogleDriveFileID ?? ""
        ).trim();

        if (!fileId) {
            return `
                <div class="verification-image">
                    <p class="verification-image-title">
                        ภาพมิเตอร์ต้นฉบับ
                    </p>
                    <div class="verification-image-missing">
                        ไม่มีข้อมูลภาพใน Google Drive
                    </div>
                </div>
            `;
        }

        const imageUrl = imageUrls.get(attemptId);
        const isLoading = imageLoading.has(attemptId);
        const imageError = imageErrors.get(attemptId);

        if (imageUrl) {
            return `
                <div class="verification-image">
                    <p class="verification-image-title">
                        ภาพมิเตอร์ต้นฉบับ
                    </p>

                    <a
                        href="${escapeHtml(imageUrl)}"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="verification-image-preview-link"
                        aria-label="เปิดภาพมิเตอร์ขนาดเต็ม"
                    >
                        <img
                            class="verification-image-preview"
                            src="${escapeHtml(imageUrl)}"
                            alt="ภาพมิเตอร์ รายการ ${escapeHtml(attemptId)}"
                            loading="lazy"
                        />
                    </a>
                </div>
            `;
        }

        if (isLoading) {
            return `
                <div class="verification-image">
                    <p class="verification-image-title">
                        ภาพมิเตอร์ต้นฉบับ
                    </p>
                    <div class="verification-image-loading">
                        กำลังโหลดภาพมิเตอร์...
                    </div>
                </div>
            `;
        }

        if (imageError) {
            return `
                <div class="verification-image">
                    <p class="verification-image-title">
                        ภาพมิเตอร์ต้นฉบับ
                    </p>

                    <div class="verification-image-missing">
                        <p>${escapeHtml(imageError)}</p>
                        <button
                            type="button"
                            class="verification-image-retry"
                            data-load-image="${escapeHtml(attemptId)}"
                        >
                            ลองโหลดภาพอีกครั้ง
                        </button>
                    </div>
                </div>
            `;
        }

        return `
            <div class="verification-image">
                <p class="verification-image-title">
                    ภาพมิเตอร์ต้นฉบับ
                </p>

                <button
                    type="button"
                    class="verification-image-retry"
                    data-load-image="${escapeHtml(attemptId)}"
                >
                    โหลดภาพมิเตอร์
                </button>
            </div>
        `;
    }

    function renderItems() {
        if (loading) {
            summary.textContent =
                "กำลังโหลดรายการตรวจสอบ...";

            list.innerHTML = `
                <div class="verification-empty">
                    กรุณารอสักครู่
                </div>
            `;

            return;
        }

        summary.textContent =
            `รายการรอตรวจสอบ: ${pendingItems.length} รายการ`;

        if (errorMessage) {
            list.innerHTML = `
                <div class="verification-error">
                    <strong>โหลดข้อมูลไม่สำเร็จ</strong>
                    <p>${escapeHtml(errorMessage)}</p>
                    <p>
                        ตรวจสอบการเข้าสู่ระบบและการเชื่อมต่อ
                        Backend แล้วลองอีกครั้ง
                    </p>
                </div>
            `;

            return;
        }

        if (pendingItems.length === 0) {
            list.innerHTML = `
                <div class="verification-empty">
                    <h3>ไม่มีรายการรอตรวจสอบ</h3>
                    <p>
                        เมื่อมีรายการ OCR ใหม่
                        รายการจะแสดงที่หน้านี้
                    </p>
                </div>
            `;

            return;
        }

        list.innerHTML = pendingItems.map(item => {
            const attemptId = escapeHtml(item.AttemptID);
            const readingId = escapeHtml(item.ReadingID);

            const ocrValue = item.OCRValue == null
                ? "อ่านค่าไม่ได้"
                : escapeHtml(item.OCRValue);

            const confidence = item.OCRConfidence == null
                ? "ไม่มีข้อมูล"
                : `${escapeHtml(item.OCRConfidence)}%`;

            const aiStatus = escapeHtml(
                item.AIStatus || "ไม่ระบุ"
            );

            return `
                <article
                    class="verification-card"
                    data-attempt-id="${attemptId}"
                >
                    <div class="verification-card-header">
                        <div>
                            <h3>
                                รายการตรวจสอบ #${attemptId}
                            </h3>
                            <p>Reading ID: ${readingId}</p>
                        </div>

                        <span class="verification-badge">
                            รอตรวจสอบ
                        </span>
                    </div>

                    ${renderImage(item)}

                    <div class="verification-details">
                        <p>
                            <strong>ค่าที่ AI อ่านได้:</strong>
                            ${ocrValue}
                        </p>

                        <p>
                            <strong>ความมั่นใจ:</strong>
                            ${confidence}
                        </p>

                        <p>
                            <strong>สถานะ OCR:</strong>
                            ${aiStatus}
                        </p>

                        <p>
                            <strong>วันที่สร้างรายการ:</strong>
                            ${escapeHtml(formatDate(item.CreatedAt))}
                        </p>
                    </div>

                    <form
                        class="verification-form"
                        data-attempt-id="${attemptId}"
                    >
                        <label>
                            ค่ามิเตอร์ที่ตรวจสอบจากภาพแล้ว

                            <input
                                name="verifiedValue"
                                type="number"
                                min="0"
                                step="0.001"
                                inputmode="decimal"
                                required
                                placeholder="กรอกค่ามิเตอร์ที่ถูกต้อง"
                            />
                        </label>

                        <label>
                            หมายเหตุ (ไม่บังคับ)

                            <textarea
                                name="verificationNote"
                                rows="2"
                                maxlength="500"
                                placeholder="เช่น ตรวจสอบตัวเลขจากภาพมิเตอร์แล้ว"
                            ></textarea>
                        </label>

                        <button
                            type="submit"
                            class="verification-submit"
                        >
                            ยืนยันค่ามิเตอร์
                        </button>
                    </form>
                </article>
            `;
        }).join("");
    }

    async function loadImage(attemptId) {
        const key = String(attemptId);

        if (
            cancelled ||
            imageUrls.has(key) ||
            imageLoading.has(key) ||
            imageRequests.has(key)
        ) {
            return;
        }

        imageLoading.add(key);
        imageErrors.delete(key);
        renderItems();

        const request = fetchVerificationImage(key);
        imageRequests.set(key, request);

        try {
            const url = await request;

            if (cancelled) {
                URL.revokeObjectURL(url);
                return;
            }

            imageUrls.set(key, url);

        } catch (error) {
            if (cancelled) return;

            imageErrors.set(
                key,
                error?.message || "ไม่สามารถโหลดภาพมิเตอร์ได้"
            );

        } finally {
            imageRequests.delete(key);
            imageLoading.delete(key);

            if (!cancelled) {
                renderItems();
            }
        }
    }

    async function loadItems() {
        loading = true;
        errorMessage = "";
        message.textContent = "";
        refreshButton.disabled = true;

        clearImageUrls();
        renderItems();

        try {
            const response = await fetchPendingVerifications();

            if (cancelled) return;

            pendingItems = Array.isArray(response?.data)
                ? response.data
                : Array.isArray(response?.items)
                    ? response.items
                    : Array.isArray(response?.verifications)
                        ? response.verifications
                        : [];

        } catch (error) {
            if (cancelled) return;

            errorMessage =
                error?.message ||
                "เกิดข้อผิดพลาดในการโหลดข้อมูล";

        } finally {
            if (!cancelled) {
                loading = false;
                refreshButton.disabled = false;
                renderItems();
            }
        }
    }

    async function handleSubmit(event) {
        const form = event.target.closest(
            ".verification-form"
        );

        if (!form) return;

        event.preventDefault();

        if (form.dataset.submitting === "true") {
            return;
        }

        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        const formData = new FormData(form);
        const verifiedValue = formData.get("verifiedValue");
        const verificationNote =
            formData.get("verificationNote") || "";

        const attemptId = form.dataset.attemptId;

        if (
            verifiedValue === "" ||
            !Number.isFinite(Number(verifiedValue)) ||
            Number(verifiedValue) < 0
        ) {
            message.textContent =
                "กรุณากรอกค่ามิเตอร์ที่ถูกต้อง";

            return;
        }

        const confirmed = window.confirm(
            `ยืนยันค่ามิเตอร์ ${verifiedValue} ` +
            `สำหรับรายการ #${attemptId} หรือไม่?`
        );

        if (!confirmed) return;

        form.dataset.submitting = "true";
        submitButton.disabled = true;
        submitButton.textContent = "กำลังบันทึก...";

        try {
            await verifyMeterReading(
                attemptId,
                Number(verifiedValue),
                verificationNote
            );

            message.textContent =
                `ยืนยันรายการ #${attemptId} สำเร็จ`;

            await loadItems();

        } catch (error) {
            message.textContent =
                error?.message ||
                "ไม่สามารถบันทึกผลตรวจสอบได้";

            form.dataset.submitting = "false";
            submitButton.disabled = false;
            submitButton.textContent =
                "ยืนยันค่ามิเตอร์";
        }
    }

    function handleImageClick(event) {
        const button = event.target.closest(
            "[data-load-image]"
        );

        if (!button) return;

        loadImage(button.dataset.loadImage);
    }

    refreshButton.addEventListener("click", loadItems);
    list.addEventListener("submit", handleSubmit);
    list.addEventListener("click", handleImageClick);

    loadItems();

    return () => {
        cancelled = true;

        clearImageUrls();

        refreshButton.removeEventListener(
            "click",
            loadItems
        );

        list.removeEventListener(
            "submit",
            handleSubmit
        );

        list.removeEventListener(
            "click",
            handleImageClick
        );
    };
}
