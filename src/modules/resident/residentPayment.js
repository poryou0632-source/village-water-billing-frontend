import "./residentPayment.css";
import {
    fetchResidentBills,
    submitResidentPayment
} from "../../api/residentApi.js";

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
    return Number(value ?? 0).toLocaleString("th-TH", {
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

function getAmount(bill) {
    return Number(
        bill.TotalAmount ??
        bill.Amount ??
        bill.WaterCharge ??
        0
    );
}

function getStatus(bill) {
    return String(
        bill.BillStatus ??
        bill.Status ??
        ""
    ).toLowerCase();
}

function isPayable(bill) {
    const status = getStatus(bill);

    return (
        status === "unpaid" ||
        status === "overdue" ||
        status === "รอชำระ" ||
        status === "เกินกำหนด"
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

function getQrSource(bill) {
    return (
        bill.QRImage ??
        bill.QRCodeImage ??
        bill.PromptPayQR ??
        bill.QRUrl ??
        bill.QRCode ??
        null
    );
}

// -------------------------------------
// Resident Payment Module
// -------------------------------------

export function mountResidentPaymentModule(root) {
    let disposed = false;
    let bills = [];
    let selectedBillId = null;
    let selectedSlip = null;
    let slipPreviewUrl = null;
    let isSubmitting = false;
    let notice = null;

    root.innerHTML = `
        <section class="resident-payment-page">

            <header class="page-header">
                <div>
                    <h2>บิลและชำระเงิน</h2>
                    <p>ตรวจสอบบิลและส่งหลักฐานการชำระค่าน้ำ</p>
                </div>

                <button
                    type="button"
                    class="btn btn-secondary"
                    id="residentPaymentRefresh"
                >
                    ↻ รีเฟรช
                </button>
            </header>

            <div id="residentPaymentContent">
                <div class="card">
                    <p>กำลังโหลดรายการบิล...</p>
                </div>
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

        content.innerHTML = `
            ${notice ? `
                <div class="card" role="status">
                    <strong>${escapeHTML(notice)}</strong>
                </div>
            ` : ""}

            <div class="stat-grid">

                <div class="card stat-card">
                    <div class="stat-label">บิลที่รอชำระ</div>
                    <div class="stat-value">${payableBills.length}</div>
                    <div class="stat-meta">รายการ</div>
                </div>

                <div class="card stat-card">
                    <div class="stat-label">รอตรวจสอบการชำระ</div>
                    <div class="stat-value">${pendingBills.length}</div>
                    <div class="stat-meta">รายการ</div>
                </div>

                <div class="card stat-card">
                    <div class="stat-label">ชำระแล้ว</div>
                    <div class="stat-value">${paidBills.length}</div>
                    <div class="stat-meta">รายการ</div>
                </div>

                <div class="card stat-card">
                    <div class="stat-label">ยอดที่รอชำระ</div>
                    <div class="stat-value">
                        ฿${money(
                            payableBills.reduce(
                                (sum, bill) => sum + getAmount(bill),
                                0
                            )
                        )}
                    </div>
                    <div class="stat-meta">บาท</div>
                </div>

            </div>

            <div class="section-heading">
                <h3>บิลที่รอชำระ</h3>
            </div>

            <div class="resident-payment-bill-list">
                ${
                    payableBills.length
                        ? payableBills.map((bill) => `
                            <article class="card resident-payment-bill">

                                <div class="resident-payment-bill-info">
                                    <div>
                                        <span class="stat-label">เลขที่บิล</span>
                                        <h3>#${escapeHTML(bill.BillID)}</h3>
                                    </div>

                                    <span class="badge badge-warning">
                                        ${getStatus(bill) === "overdue"
                                            ? "เกินกำหนด"
                                            : "รอชำระ"}
                                    </span>
                                </div>

                                <div class="resident-payment-bill-detail">
                                    <div>
                                        <span>ประจำเดือน</span>
                                        <strong>
                                            ${escapeHTML(
                                                bill.BillingMonth ??
                                                bill.BillMonth ??
                                                "-"
                                            )}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>หน่วยน้ำ</span>
                                        <strong>
                                            ${escapeHTML(bill.UsageUnit ?? "-")}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>วันครบกำหนด</span>
                                        <strong>
                                            ${formatDate(bill.DueDate)}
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
                                        data-select-bill="${escapeHTML(bill.BillID)}"
                                    >
                                        เลือกชำระบิลนี้
                                    </button>
                                </div>

                            </article>
                        `).join("")
                        : `
                            <div class="card">
                                <div class="empty-state">
                                    <h3>ไม่มีบิลที่รอชำระ</h3>
                                    <p>ขณะนี้ไม่มีรายการบิลที่ต้องชำระ</p>
                                </div>
                            </div>
                        `
                }
            </div>

            <div class="section-heading">
                <h3>รายการรอตรวจสอบ</h3>
            </div>

            <div class="resident-payment-pending-list">
                ${
                    pendingBills.length
                        ? pendingBills.map((bill) => `
                            <article class="card resident-payment-bill">

                                <div class="resident-payment-bill-info">
                                    <div>
                                        <span class="stat-label">เลขที่บิล</span>
                                        <h3>#${escapeHTML(bill.BillID)}</h3>
                                    </div>

                                    <span class="badge badge-warning">
                                        รอตรวจสอบ
                                    </span>
                                </div>

                                <div class="resident-payment-bill-detail">
                                    <div>
                                        <span>ประจำเดือน</span>
                                        <strong>
                                            ${escapeHTML(
                                                bill.BillingMonth ??
                                                bill.BillMonth ??
                                                "-"
                                            )}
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
                                <p>ไม่มีรายการที่รอตรวจสอบ</p>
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
    // Select Bill
    // -------------------------------------

    function selectBill(billId) {
        clearSlipPreview();

        selectedBillId = String(billId);

        renderPaymentDetail();

        content
            .querySelector("#residentPaymentDetail")
            ?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
    }

    // -------------------------------------
    // Payment Detail
    // -------------------------------------

    function renderPaymentDetail() {
        const panel = content.querySelector("#residentPaymentDetail");

        if (!panel) return;

        const bill = bills.find(
            (item) => String(item.BillID) === selectedBillId
        );

        if (!bill || !isPayable(bill)) {
            panel.innerHTML = "";
            return;
        }

        const qrSource = getQrSource(bill);

        panel.innerHTML = `
            <section class="card resident-payment-detail">

                <div class="section-heading">
                    <div>
                        <h3>รายละเอียดการชำระเงิน</h3>
                        <p>บิลเลขที่ #${escapeHTML(bill.BillID)}</p>
                    </div>
                </div>

                <div class="resident-payment-total">
                    <span>ยอดที่ต้องชำระ</span>
                    <strong>฿${money(getAmount(bill))}</strong>
                </div>

                <div class="resident-payment-qr">

                    <h3>สแกน QR Code เพื่อชำระเงิน</h3>

                    ${
                        qrSource
                            ? `
                                <img
                                    src="${escapeHTML(qrSource)}"
                                    alt="QR Code สำหรับชำระบิล ${escapeHTML(bill.BillID)}"
                                    class="resident-payment-qr-image"
                                />
                            `
                            : `
                                <div class="resident-payment-qr-placeholder">
                                    <div class="resident-payment-qr-icon">▦</div>
                                    <strong>ยังไม่มี QR Code สำหรับบิลนี้</strong>
                                    <p>
                                        ระบบจะแสดง QR Code เมื่อ Backend
                                        ส่งข้อมูล QR ของบิลนี้มา
                                    </p>
                                </div>
                            `
                    }

                    <p class="resident-payment-qr-note">
                        กรุณาตรวจสอบยอดเงินให้ตรงกับยอดในใบแจ้งหนี้ก่อนชำระ
                    </p>

                </div>

                <div class="resident-payment-upload">

                    <h3>แนบหลักฐานการชำระเงิน</h3>

                    <p>
                        เลือกรูปภาพสลิปจากอุปกรณ์ของคุณ
                    </p>

                    <label
                        for="residentPaymentSlip"
                        class="resident-payment-upload-box"
                    >
                        <span class="resident-payment-upload-icon">＋</span>
                        <strong>เลือกไฟล์รูปภาพสลิป</strong>
                        <span>รองรับ JPG, PNG และ WebP ขนาดไม่เกิน 5 MB</span>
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
                    ></p>

                </div>

            </section>
        `;

        const fileInput = panel.querySelector("#residentPaymentSlip");
        const preview = panel.querySelector("#residentPaymentSlipPreview");
        const submitButton = panel.querySelector("#residentPaymentSubmit");
        const message = panel.querySelector("#residentPaymentMessage");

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
                        <strong>${escapeHTML(file.name)}</strong>
                        <p>${(file.size / 1024).toFixed(1)} KB</p>
                    </div>

                </div>
            `;

            submitButton.disabled = false;
        });

        // -------------------------------------
        // Submit Payment
        // -------------------------------------

        submitButton.addEventListener("click", async () => {
            if (isSubmitting) return;

            if (!selectedSlip) {
                message.textContent =
                    "กรุณาเลือกรูปภาพสลิปก่อนส่ง";
                return;
            }

            const currentBill = bills.find(
                (item) => String(item.BillID) === selectedBillId
            );

            if (!currentBill || !isPayable(currentBill)) {
                message.textContent =
                    "ไม่พบบิลที่สามารถชำระได้ กรุณารีเฟรชรายการบิล";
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
                    BillID: currentBill.BillID,
                    Amount: getAmount(currentBill),
                    SlipImage: selectedSlip
                });

                if (disposed) return;

                clearSlipPreview();
                selectedBillId = null;

                notice =
                    "ส่งหลักฐานการชำระเงินเรียบร้อยแล้ว กรุณารอเจ้าหน้าที่ตรวจสอบ";

                await loadBills();

            } catch (error) {
                if (disposed) return;

                console.error(
                    "Submit resident payment error:",
                    error
                );

                message.textContent =
                    error.message ||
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

    async function loadBills() {
        if (disposed) return;

        refreshButton.disabled = true;

        content.innerHTML = `
            <div class="card">
                <p>กำลังโหลดรายการบิล...</p>
            </div>
        `;

        try {
            const response = await fetchResidentBills();

            if (disposed) return;

            bills = unwrapBills(response);

            selectedBillId = null;
            clearSlipPreview();

            render();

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

                        <p>
                            ${escapeHTML(
                                error.message ||
                                "กรุณาลองใหม่อีกครั้ง"
                            )}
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

            content
                .querySelector("#residentPaymentRetry")
                ?.addEventListener("click", loadBills);

        } finally {
            if (!disposed) {
                refreshButton.disabled = false;
            }
        }
    }

    // -------------------------------------
    // Initialize
    // -------------------------------------

    refreshButton.addEventListener("click", () => {
        notice = null;
        loadBills();
    });

    loadBills();

    // -------------------------------------
    // Cleanup
    // -------------------------------------

    return () => {
        disposed = true;

        clearSlipPreview();

        refreshButton.removeEventListener(
            "click",
            loadBills
        );

        root.innerHTML = "";
    };
}
