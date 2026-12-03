
import "./residentPayment.css";

import {
    fetchResidentBills,
    fetchResidentBillQR,
    submitResidentPayment
} from "../../api/residentApi.js";

import { getNavigationState } from "../../js/router.js";

// -------------------------------------
// Helpers
// -------------------------------------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function money(value) {
    const amount = Number(value ?? 0);

    return (Number.isFinite(amount) ? amount : 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return escapeHTML(value);
    }

    return date.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
}

function getBillKey(bill) {
    return bill?.BillID ?? bill?.billId ?? null;
}

function getAmount(bill) {
    const amount = Number(
        bill.TotalAmount ??
        bill.Amount ??
        bill.WaterCharge ??
        bill.totalAmount ??
        bill.amount ??
        0
    );

    return Number.isFinite(amount) ? amount : 0;
}

function getStatus(bill) {
    return String(
        bill.BillStatus ??
        bill.Status ??
        bill.status ??
        ""
    )
        .trim()
        .toLowerCase()
        .replace(/[\s-]/g, "_");
}

function isPayable(bill) {
    const status = getStatus(bill);

    return (
        status === "unpaid" ||
        status === "overdue" ||
        status === "รอชำระ" ||
        status === "เกินกำหนด" ||
        status === "ค้างชำระ"
    );
}

function isOverdue(bill) {
    const status = getStatus(bill);

    return (
        status === "overdue" ||
        status === "เกินกำหนด" ||
        status === "ค้างชำระ"
    );
}

function isPending(bill) {
    const status = getStatus(bill);

    return (
        status.includes("pendingverification") ||
        status.includes("pending_verification") ||
        status.includes("รอตรวจสอบ")
    );
}

function isPaid(bill) {
    const status = getStatus(bill);

    return (
        status === "paid" ||
        status === "ชำระแล้ว"
    );
}

function unwrapBills(response) {
    const data = response?.data ?? response;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.bills)) return data.bills;
    if (Array.isArray(data?.items)) return data.items;

    return [];
}

function getBillMonth(bill) {
    return (
        bill.BillingMonth ??
        bill.BillMonth ??
        bill.Month ??
        bill.billingMonth ??
        "-"
    );
}

function getBillId(bill) {
    return (
        getBillKey(bill) ??
        bill.ReferenceNo ??
        "-"
    );
}

// -------------------------------------
// Render Helpers
// -------------------------------------

function renderStatCard(label, value, description, icon, color) {
    return `
        <div class="card stat-card">
            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                gap:10px;
                margin-bottom:10px;
            ">
                <div class="stat-label">
                    ${escapeHTML(label)}
                </div>

                <div aria-hidden="true" style="
                    width:38px;
                    height:38px;
                    flex-shrink:0;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    border-radius:11px;
                    background:${color};
                    font-size:18px;
                ">
                    ${escapeHTML(icon)}
                </div>
            </div>

            <div class="stat-value">
                ${escapeHTML(value)}
            </div>

            <div class="stat-meta">
                ${escapeHTML(description)}
            </div>
        </div>
    `;
}

function renderLoading() {
    return `
        <div class="card" style="
            padding:32px 20px;
            text-align:center;
        ">
            <div class="loading-row" style="
                display:flex;
                justify-content:center;
                margin-bottom:12px;
            ">
                <div class="spinner"></div>
            </div>

            <p style="
                margin:0;
                color:var(--muted);
                font-size:0.9rem;
            ">
                กำลังโหลดรายการบิล...
            </p>
        </div>
    `;
}

function renderEmptyState(title, description) {
    return `
        <div class="card">
            <div class="empty-state">
                <div class="empty-state-icon" aria-hidden="true">
                    ▤
                </div>

                <h3>${escapeHTML(title)}</h3>
                <p>${escapeHTML(description)}</p>
            </div>
        </div>
    `;
}

// -------------------------------------
// Resident Payment Module
// -------------------------------------

export function mountResidentPaymentModule(root) {
    if (!root) return;

    let disposed = false;
    let bills = [];
    let selectedBillId = null;
    let selectedSlip = null;
    let slipPreviewUrl = null;
    let isSubmitting = false;
    let isLoading = false;
    let notice = null;

    // PromptPay QR state
    let qrData = null;
    let isLoadingQR = false;
    let qrError = null;
    let qrRequestId = 0;

    // รับ BillID จากหน้ารายการบิลหรือ Dashboard
    const navigationState = getNavigationState();

    let requestedBillId =
        navigationState?.BillID != null
            ? String(navigationState.BillID)
            : navigationState?.billId != null
                ? String(navigationState.billId)
                : null;

    root.innerHTML = `
        <section class="resident-payment-page">

            <header class="page-header">
                <div>
                    <p>
                        ตรวจสอบบิลและส่งหลักฐานการชำระค่าน้ำ
                    </p>
                </div>

                <button
                    type="button"
                    class="btn btn-secondary"
                    id="residentPaymentRefresh"
                >
                    ↻ รีเฟรชข้อมูล
                </button>
            </header>

            <div id="residentPaymentContent">
                ${renderLoading()}
            </div>

        </section>
    `;

    const content = root.querySelector("#residentPaymentContent");
    const refreshButton = root.querySelector("#residentPaymentRefresh");

    // -------------------------------------
    // Slip Preview Cleanup
    // -------------------------------------

    function clearSlipPreview() {
        if (slipPreviewUrl) {
            URL.revokeObjectURL(slipPreviewUrl);
            slipPreviewUrl = null;
        }

        selectedSlip = null;
    }

    // -------------------------------------
    // Render Main Page
    // -------------------------------------

    function render() {
        if (disposed) return;

        const payableBills = bills.filter(isPayable);
        const pendingBills = bills.filter(isPending);
        const paidBills = bills.filter(isPaid);

        const outstandingAmount = payableBills.reduce(
            (sum, bill) => sum + getAmount(bill),
            0
        );

        content.innerHTML = `
            ${notice ? `
                <div class="card" role="status" style="
                    margin-bottom:20px;
                    border-color:#bbf7d0;
                    background:#f0fdf4;
                    color:#166534;
                ">
                    <strong>✓ ${escapeHTML(notice)}</strong>
                </div>
            ` : ""}

            ${
                // ซ่อนการ์ดสรุปทั้ง 4 ช่องเมื่อกำลังเลือกบิล
                selectedBillId === null
                    ? `
                        <div class="stat-grid">

                            ${renderStatCard(
                                "บิลที่รอชำระ",
                                payableBills.length,
                                "รายการที่ยังไม่ได้ชำระ",
                                "!",
                                "#fff1f2"
                            )}

                            ${renderStatCard(
                                "รอตรวจสอบการชำระ",
                                pendingBills.length,
                                "รอเจ้าหน้าที่ตรวจสอบ",
                                "◷",
                                "#fff7ed"
                            )}

                            ${renderStatCard(
                                "ชำระแล้ว",
                                paidBills.length,
                                "รายการที่ชำระเรียบร้อย",
                                "✓",
                                "#ecfdf5"
                            )}

                            ${renderStatCard(
                                "ยอดที่รอชำระ",
                                `฿${money(outstandingAmount)}`,
                                "ยอดรวมจากบิลที่ยังไม่ชำระ",
                                "฿",
                                "#eff6ff"
                            )}

                        </div>
                    `
                    : ""
            }

            <div class="section-heading">
                <div>
                    <h3>บิลที่รอชำระ</h3>
                    <p>เลือกบิลที่ต้องการชำระเงิน</p>
                </div>

                <span>${payableBills.length} รายการ</span>
            </div>

            <div class="resident-payment-bill-list">
                ${
                    payableBills.length
                        ? payableBills.map((bill) => {
                            const overdue = isOverdue(bill);
                            const billId = getBillKey(bill);

                            return `
                                <article class="card resident-payment-bill">

                                    <div class="resident-payment-bill-info">
                                        <div>
                                            <span class="stat-label">
                                                เลขที่บิล
                                            </span>

                                            <h3>
                                                #${escapeHTML(getBillId(bill))}
                                            </h3>
                                        </div>

                                        <span class="badge ${
                                            overdue
                                                ? "badge-danger"
                                                : "badge-warning"
                                        }">
                                            ${overdue ? "เกินกำหนด" : "รอชำระ"}
                                        </span>
                                    </div>

                                    <div class="resident-payment-bill-detail">

                                        <div>
                                            <span>ประจำเดือน</span>
                                            <strong>
                                                ${escapeHTML(getBillMonth(bill))}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>หน่วยน้ำ</span>
                                            <strong>
                                                ${escapeHTML(
                                                    bill.UsageUnit ??
                                                    bill.usageUnit ??
                                                    "-"
                                                )}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>วันครบกำหนด</span>
                                            <strong>
                                                ${formatDate(
                                                    bill.DueDate ??
                                                    bill.dueDate
                                                )}
                                            </strong>
                                        </div>

                                    </div>

                                    <div class="resident-payment-bill-footer">
                                        <div>
                                            <span>ยอดที่ต้องชำระ</span>

                                            <strong class="resident-payment-amount">
                                                ฿${money(getAmount(bill))}
                                            </strong>
                                        </div>

                                        <button
                                            type="button"
                                            class="btn btn-primary"
                                            data-select-bill="${escapeHTML(billId ?? "")}"
                                            ${billId == null ? "disabled" : ""}
                                        >
                                            ${
                                                String(billId) === selectedBillId
                                                    ? "กำลังเลือกบิลนี้"
                                                    : "เลือกชำระบิลนี้"
                                            }
                                        </button>
                                    </div>

                                </article>
                            `;
                        }).join("")
                        : renderEmptyState(
                            "ไม่มีบิลที่รอชำระ",
                            "ขณะนี้ไม่มีรายการบิลที่ต้องชำระ"
                        )
                }
            </div>

            <div class="section-heading">
                <div>
                    <h3>รายการรอตรวจสอบ</h3>
                    <p>รายการที่ส่งหลักฐานการชำระแล้ว</p>
                </div>

                <span>${pendingBills.length} รายการ</span>
            </div>

            <div class="resident-payment-pending-list">
                ${
                    pendingBills.length
                        ? pendingBills.map((bill) => `
                            <article class="card resident-payment-bill">

                                <div class="resident-payment-bill-info">
                                    <div>
                                        <span class="stat-label">
                                            เลขที่บิล
                                        </span>

                                        <h3>
                                            #${escapeHTML(getBillId(bill))}
                                        </h3>
                                    </div>

                                    <span class="badge badge-warning">
                                        ◷ รอตรวจสอบ
                                    </span>
                                </div>

                                <div class="resident-payment-bill-detail">

                                    <div>
                                        <span>ประจำเดือน</span>
                                        <strong>
                                            ${escapeHTML(getBillMonth(bill))}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>ยอดชำระ</span>
                                        <strong>
                                            ฿${money(getAmount(bill))}
                                        </strong>
                                    </div>

                                </div>

                                <p class="resident-payment-warning">
                                    ระบบได้รับรายการแล้ว กรุณารอเจ้าหน้าที่ตรวจสอบหลักฐาน
                                </p>

                            </article>
                        `).join("")
                        : `
                            <div class="card">
                                <p style="
                                    margin:0;
                                    color:#8492a6;
                                    font-size:13px;
                                ">
                                    ไม่มีรายการที่รอตรวจสอบ
                                </p>
                            </div>
                        `
                }
            </div>

            <div id="residentPaymentDetail"></div>
        `;

        content
            .querySelectorAll("[data-select-bill]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    selectBill(button.dataset.selectBill);
                });
            });

        if (selectedBillId !== null) {
            renderPaymentDetail();
        }
    }

    // -------------------------------------
    // Load PromptPay QR
    // -------------------------------------

    async function loadBillQR(billId) {
        if (disposed || !billId) return;

        const requestId = ++qrRequestId;

        qrData = null;
        qrError = null;
        isLoadingQR = true;

        renderPaymentDetail();

        try {
            const response = await fetchResidentBillQR(billId);

            // ป้องกันผลตอบกลับเก่าทับข้อมูลบิลที่เลือกใหม่
            if (
                disposed ||
                requestId !== qrRequestId ||
                selectedBillId !== String(billId)
            ) {
                return;
            }

            const data =
                response?.data?.data ??
                response?.data ??
                response;

            const qrDataURL =
                data?.QRDataURL ??
                data?.qrDataURL ??
                data?.qrImage ??
                null;

            if (
                typeof qrDataURL !== "string" ||
                !/^data:image\/(png|jpeg|jpg);base64,/i.test(qrDataURL)
            ) {
                throw new Error(
                    "ระบบไม่ได้ส่งรูป QR PromptPay กลับมา"
                );
            }

            const amount = Number(
                data?.Amount ?? data?.amount
            );

            if (!Number.isFinite(amount) || amount <= 0) {
                throw new Error("ยอดเงินใน QR ไม่ถูกต้อง");
            }

            qrData = {
                BillID: data?.BillID ?? billId,
                Amount: amount,
                QRDataURL: qrDataURL
            };

        } catch (error) {
            if (
                disposed ||
                requestId !== qrRequestId ||
                selectedBillId !== String(billId)
            ) {
                return;
            }

            console.error(
                "Load resident PromptPay QR error:",
                error
            );

            qrError =
                error?.message ||
                "ไม่สามารถสร้าง QR PromptPay ได้";

        } finally {
            if (
                !disposed &&
                requestId === qrRequestId &&
                selectedBillId === String(billId)
            ) {
                isLoadingQR = false;
                renderPaymentDetail();
            }
        }
    }

    // -------------------------------------
    // Select Bill
    // -------------------------------------

    function selectBill(billId) {
        if (disposed || isSubmitting || !billId) return;

        const bill = bills.find(
            (item) => String(getBillKey(item)) === String(billId)
        );

        if (!bill || !isPayable(bill)) return;

        clearSlipPreview();

        selectedBillId = String(billId);

        qrData = null;
        qrError = null;
        isLoadingQR = true;

        // Render ใหม่เพื่อซ่อนการ์ดสรุป 4 ช่อง
        render();

        content
            .querySelector("#residentPaymentDetail")
            ?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        loadBillQR(billId);
    }

    // -------------------------------------
    // Payment Detail
    // -------------------------------------

    function renderPaymentDetail() {
        const panel = content.querySelector("#residentPaymentDetail");

        if (!panel) return;

        const bill = bills.find(
            (item) => String(getBillKey(item)) === selectedBillId
        );

        if (!bill || !isPayable(bill)) {
            panel.innerHTML = "";
            return;
        }

        panel.innerHTML = `
            <section class="card resident-payment-detail">

                <div class="section-heading">
                    <div>
                        <h3>รายละเอียดการชำระเงิน</h3>
                        <p>
                            บิลเลขที่ #${escapeHTML(getBillId(bill))}
                        </p>
                    </div>
                </div>

                <div class="resident-payment-total">
                    <span>ยอดที่ต้องชำระ</span>
                    <strong>
                        ฿${money(getAmount(bill))}
                    </strong>
                </div>

                <div class="resident-payment-qr">

                    <h3>สแกน QR Code เพื่อชำระเงิน</h3>

                    ${
                        isLoadingQR
                            ? `
                                <div class="resident-payment-qr-placeholder" role="status">
                                    <div class="spinner"></div>

                                    <strong>
                                        กำลังสร้าง QR PromptPay...
                                    </strong>

                                    <p>กรุณารอสักครู่</p>
                                </div>
                            `
                            : qrData?.QRDataURL
                                ? `
                                    <div class="resident-payment-qr-result">

                                        <img
                                            src="${escapeHTML(qrData.QRDataURL)}"
                                            alt="QR PromptPay สำหรับบิล ${escapeHTML(getBillId(bill))}"
                                            class="resident-payment-qr-image"
                                        />

                                        <p class="resident-payment-qr-amount">
                                            ยอดเงินใน QR
                                            <strong>
                                                ฿${money(qrData.Amount)}
                                            </strong>
                                        </p>

                                        <a
                                            href="${escapeHTML(qrData.QRDataURL)}"
                                            download="PromptPay-Bill-${escapeHTML(getBillId(bill))}.png"
                                            class="btn btn-secondary"
                                        >
                                            ดาวน์โหลด QR Code
                                        </a>

                                    </div>
                                `
                                : `
                                    <div class="resident-payment-qr-placeholder">

                                        <div class="resident-payment-qr-icon">
                                            ▦
                                        </div>

                                        <strong>
                                            ไม่สามารถสร้าง QR PromptPay ได้
                                        </strong>

                                        <p>
                                            ${escapeHTML(
                                                qrError || "กรุณาลองใหม่อีกครั้ง"
                                            )}
                                        </p>

                                        <button
                                            type="button"
                                            class="btn btn-secondary"
                                            id="residentPaymentRetryQR"
                                        >
                                            ลองสร้าง QR อีกครั้ง
                                        </button>

                                    </div>
                                `
                    }

                    <p class="resident-payment-qr-note">
                        กรุณาตรวจสอบยอดเงินและชื่อบัญชีปลายทางก่อนชำระ
                    </p>

                </div>

                <div class="resident-payment-upload">

                    <h3>แนบหลักฐานการชำระเงิน</h3>

                    <p>
                        หลังจากชำระเงินแล้ว กรุณาเลือกรูปภาพสลิปเพื่อส่งให้เจ้าหน้าที่ตรวจสอบ
                    </p>

                    <label
                        for="residentPaymentSlip"
                        class="resident-payment-upload-box"
                    >
                        <span class="resident-payment-upload-icon">
                            ＋
                        </span>

                        <strong>เลือกไฟล์รูปภาพสลิป</strong>

                        <span>
                            รองรับ JPG, PNG และ WebP ขนาดไม่เกิน 5 MB
                        </span>
                    </label>

                    <input
                        type="file"
                        id="residentPaymentSlip"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                    />

                    <div id="residentPaymentSlipPreview"></div>

                    <p class="resident-payment-warning">
                        หลังส่งหลักฐานแล้ว สถานะจะเป็นรอตรวจสอบ
                        จนกว่าเจ้าหน้าที่จะยืนยันการชำระเงิน
                    </p>

                    <button
                        type="button"
                        class="btn btn-primary"
                        id="residentPaymentSubmit"
                        disabled
                    >
                        ส่งหลักฐานการชำระเงิน
                    </button>

                    <p
                        id="residentPaymentMessage"
                        role="status"
                        aria-live="polite"
                    ></p>

                </div>

            </section>
        `;

        const fileInput = panel.querySelector("#residentPaymentSlip");
        const preview = panel.querySelector("#residentPaymentSlipPreview");
        const submitButton = panel.querySelector("#residentPaymentSubmit");
        const message = panel.querySelector("#residentPaymentMessage");

        // ลองสร้าง QR ใหม่
        panel
            .querySelector("#residentPaymentRetryQR")
            ?.addEventListener("click", () => {
                if (selectedBillId) {
                    loadBillQR(selectedBillId);
                }
            });

        // -------------------------------------
        // Select Slip Image
        // -------------------------------------

        fileInput.addEventListener("change", () => {
            clearSlipPreview();

            preview.innerHTML = "";
            submitButton.disabled = true;
            message.textContent = "";

            const file = fileInput.files?.[0];

            if (!file) return;

            const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (!allowedTypes.includes(file.type)) {
                message.textContent =
                    "กรุณาเลือกไฟล์ JPG, PNG หรือ WebP";

                fileInput.value = "";
                return;
            }

            if (file.size > 5 * 1024 * 1024) {
                message.textContent =
                    "ไฟล์ต้องมีขนาดไม่เกิน 5 MB";

                fileInput.value = "";
                return;
            }

            selectedSlip = file;
            slipPreviewUrl = URL.createObjectURL(file);

            preview.innerHTML = `
                <div class="resident-payment-slip-preview">

                    <img
                        src="${slipPreviewUrl}"
                        alt="ตัวอย่างสลิปที่เลือก"
                    />

                    <div>
                        <strong>
                            ${escapeHTML(file.name)}
                        </strong>

                        <p>
                            ${(file.size / 1024).toFixed(1)} KB
                        </p>
                    </div>

                </div>
            `;

            submitButton.disabled = false;
        });

        // -------------------------------------
        // Submit Payment
        // -------------------------------------

        submitButton.addEventListener("click", async () => {
            if (isSubmitting || disposed) return;

            if (!selectedSlip) {
                message.textContent =
                    "กรุณาเลือกรูปภาพสลิปก่อนส่ง";
                return;
            }

            const currentBill = bills.find(
                (item) => String(getBillKey(item)) === selectedBillId
            );

            if (!currentBill || !isPayable(currentBill)) {
                message.textContent =
                    "ไม่พบบิลที่สามารถชำระได้ กรุณารีเฟรชรายการบิล";
                return;
            }

            const currentBillId = getBillKey(currentBill);

            if (currentBillId == null) {
                message.textContent =
                    "ไม่พบรหัสบิล กรุณารีเฟรชรายการบิล";
                return;
            }

            isSubmitting = true;

            submitButton.disabled = true;
            fileInput.disabled = true;
            refreshButton.disabled = true;

            submitButton.textContent = "กำลังส่งหลักฐาน...";
            message.textContent =
                "กำลังอัปโหลดหลักฐานการชำระเงิน กรุณารอสักครู่...";

            try {
                await submitResidentPayment({
                    BillID: currentBillId,
                    Amount: getAmount(currentBill),
                    SlipImage: selectedSlip
                });

                if (disposed) return;

                clearSlipPreview();
                selectedBillId = null;

                notice =
                    "ส่งหลักฐานการชำระเงินเรียบร้อยแล้ว กรุณารอเจ้าหน้าที่ตรวจสอบ";

                // โหลดรายการบิลใหม่ แม้กำลังอยู่ในขั้นตอน Submit
                await loadBills(true);

            } catch (error) {
                if (disposed) return;

                console.error(
                    "Submit resident payment error:",
                    error
                );

                message.textContent =
                    error?.message ||
                    "ไม่สามารถส่งหลักฐานได้ กรุณาลองใหม่อีกครั้ง";

                submitButton.disabled = false;
                fileInput.disabled = false;

                submitButton.textContent =
                    "ส่งหลักฐานการชำระเงิน";

            } finally {
                isSubmitting = false;

                if (!disposed) {
                    refreshButton.disabled = false;
                }
            }
        });
    }

    // -------------------------------------
    // Load Bills
    // -------------------------------------
async function loadBills(allowDuringSubmit = false) {
    if (
        disposed ||
        isLoading ||
        (isSubmitting && !allowDuringSubmit)
    ) {
        return;
    }

    // จำบิลที่กำลังเปิดอยู่ก่อนรีเฟรช
    const billToKeep = selectedBillId ?? requestedBillId;

    isLoading = true;
    refreshButton.disabled = true;
    content.innerHTML = renderLoading();

    try {
        const response = await fetchResidentBills();

        if (disposed) return;

        bills = unwrapBills(response);

        clearSlipPreview();

        // คืนค่าบิลเดิมหลังโหลดข้อมูลใหม่
        const billToRestore = billToKeep != null
            ? String(billToKeep)
            : null;

        const billAfterRefresh = billToRestore
            ? bills.find(
                (bill) =>
                    String(getBillKey(bill)) === billToRestore &&
                    isPayable(bill)
            )
            : null;

        selectedBillId = billAfterRefresh
            ? String(getBillKey(billAfterRefresh))
            : null;

        requestedBillId = null;

        // รีเซ็ต QR เพื่อสร้างใหม่จากข้อมูลล่าสุด
        qrData = null;
        qrError = null;
        isLoadingQR = false;

        // ถ้ายังมีบิลเดิมอยู่ render จะซ่อนการ์ดสรุป 4 ช่อง
        render();

        if (selectedBillId !== null) {
            loadBillQR(selectedBillId);

            content
                .querySelector("#residentPaymentDetail")
                ?.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
        }

    } catch (error) {
        if (disposed) return;

        console.error(
            "Load resident payment bills error:",
            error
        );

        content.innerHTML = `
            <div class="card">
                <div class="empty-state">
                    <h3>ไม่สามารถโหลดรายการบิลได้</h3>

                    <p id="residentPaymentLoadError">
                        กรุณาลองใหม่อีกครั้ง
                    </p>

                    <button
                        type="button"
                        class="btn btn-primary"
                        id="residentPaymentRetry"
                    >
                        ลองอีกครั้ง
                    </button>
                </div>
            </div>
        `;

        const errorMessage = content.querySelector(
            "#residentPaymentLoadError"
        );

        if (errorMessage) {
            errorMessage.textContent =
                error?.message || "กรุณาลองใหม่อีกครั้ง";
        }

        content
            .querySelector("#residentPaymentRetry")
            ?.addEventListener("click", loadBills);

    } finally {
        isLoading = false;

        if (!disposed) {
            refreshButton.disabled = false;
        }
    }
}

    // -------------------------------------
    // Refresh
    // -------------------------------------

function handleRefresh() {
    if (disposed || isSubmitting || isLoading) return;

    notice = null;

    // สำคัญ: ไม่ล้าง selectedBillId
    // เพื่อให้ระบบจำบิลเดิมหลังรีเฟรช

    // ยกเลิกคำขอ QR เก่าที่อาจยังทำงานอยู่
    qrRequestId += 1;

    qrData = null;
    qrError = null;
    isLoadingQR = false;

    clearSlipPreview();

    loadBills();
}

    // -------------------------------------
    // Initialize
    // -------------------------------------

    loadBills();

    // -------------------------------------
    // Cleanup
    // -------------------------------------

    return () => {
        disposed = true;

        // ป้องกันผลตอบกลับ QR หลังออกจากหน้า
        qrRequestId += 1;

        clearSlipPreview();

        refreshButton.removeEventListener(
            "click",
            handleRefresh
        );

        root.innerHTML = "";
    };
}
