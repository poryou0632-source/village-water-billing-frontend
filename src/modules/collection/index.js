
import {
    loadCollectionBills
} from "../../js/services/collectionService.js";

import {
    collectionStore
} from "../../js/state/store.js";

import {
    receivePayment,
    fetchPayments,
    fetchPaymentSlip,
    approvePayment,
    rejectPayment
} from "../../api/paymentApi.js";

import "./collection.css";

export function mountCollectionModule(root) {
    let disposed = false;
    let unsubscribe = null;
    let selectedBillId = null;
    let savedMessage = "";
    let payments = [];
    let paymentLoading = false;
    let slipObjectUrl = null;

    const escapeHTML = (value) =>
        String(value ?? "").replace(/[&<>"']/g, (char) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);

    const money = (value) =>
        Number(value || 0).toLocaleString("th-TH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    const getLocalDate = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    };

    const statusLabel = {
        Unpaid: "รอชำระ",
        PendingVerification: "รอตรวจสอบ",
        Overdue: "เกินกำหนด",
        Paid: "ชำระแล้ว",
        Cancelled: "ยกเลิก"
    };

    async function reloadBills() {
        collectionStore.setState({
            loading: true,
            error: null
        });

        try {
            const month =
                root.querySelector("#collectionMonth")?.value || "";

            const bills = await loadCollectionBills(month);

            if (disposed) return;

            collectionStore.setState({
                bills,
                loading: false,
                lastFetchedAt: new Date().toISOString()
            });

            render();
        } catch (err) {
            if (disposed) return;

            collectionStore.setState({
                loading: false,
                error: err.message || "โหลดรายการบิลไม่สำเร็จ"
            });

            render();
        }
    }

    async function reloadPayments() {
        paymentLoading = true;
        render();

        try {
            const response = await fetchPayments();

            if (!response?.success || !Array.isArray(response.data)) {
                throw new Error(response?.message || "โหลดรายการชำระเงินไม่สำเร็จ");
            }

            payments = response.data.filter((payment) =>
                payment.PaymentMethod === "QR" &&
                ["Pending", "UnderReview"].includes(payment.Status)
            );
        } catch (err) {
            console.error("โหลดรายการ QR ไม่สำเร็จ:", err);
            payments = [];
        } finally {
            paymentLoading = false;
            if (!disposed) render();
        }
    }

    function formatPaymentDate(value) {
        if (!value) return "-";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "-";
        return date.toLocaleString("th-TH", {
            dateStyle: "short",
            timeStyle: "short"
        });
    }

    async function showPaymentSlip(paymentId) {
        try {
            const blob = await fetchPaymentSlip(paymentId);

            if (!(blob instanceof Blob)) {
                throw new Error("ไม่พบข้อมูลภาพสลิปจากเซิร์ฟเวอร์");
            }

            if (slipObjectUrl) {
                URL.revokeObjectURL(slipObjectUrl);
            }

            slipObjectUrl = URL.createObjectURL(blob);

            let modal = root.querySelector("#paymentSlipModal");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "paymentSlipModal";
                modal.className = "collection-slip-modal";
                root.appendChild(modal);
            }

            modal.innerHTML = `
                <div class="collection-slip-dialog" role="dialog" aria-modal="true">
                    <div class="collection-slip-header">
                        <h3>หลักฐานการชำระเงิน #${escapeHTML(paymentId)}</h3>
                        <button type="button" id="closePaymentSlip" aria-label="ปิด">×</button>
                    </div>
                    <img src="${slipObjectUrl}" alt="ภาพสลิปการชำระเงิน">
                </div>
            `;

            modal.querySelector("#closePaymentSlip")?.addEventListener("click", closePaymentSlip);
            modal.addEventListener("click", (event) => {
                if (event.target === modal) closePaymentSlip();
            });
        } catch (err) {
            alert(err.message || "ไม่สามารถเปิดภาพสลิปได้");
        }
    }

    function closePaymentSlip() {
        root.querySelector("#paymentSlipModal")?.remove();
        if (slipObjectUrl) {
            URL.revokeObjectURL(slipObjectUrl);
            slipObjectUrl = null;
        }
    }

    async function handleApprovePayment(paymentId) {
        const confirmed = window.confirm("ยืนยันอนุมัติการชำระเงินรายการนี้ใช่หรือไม่?");
        if (!confirmed) return;

        try {
            const response = await approvePayment(paymentId);
            if (!response?.success) {
                throw new Error(response?.message || "อนุมัติรายการไม่สำเร็จ");
            }

            alert("อนุมัติการชำระเงินเรียบร้อยแล้ว");
            await Promise.all([reloadPayments(), reloadBills()]);
        } catch (err) {
            alert(err.message || "ไม่สามารถอนุมัติรายการได้");
        }
    }

    async function handleRejectPayment(paymentId) {
        const remark = window.prompt("กรุณาระบุเหตุผลที่ปฏิเสธการชำระเงิน:");
        if (remark === null) return;

        const reason = remark.trim();
        if (!reason) {
            alert("กรุณาระบุเหตุผลก่อนปฏิเสธรายการ");
            return;
        }

        try {
            const response = await rejectPayment(paymentId, reason);
            if (!response?.success) {
                throw new Error(response?.message || "ปฏิเสธรายการไม่สำเร็จ");
            }

            alert("ปฏิเสธการชำระเงินเรียบร้อยแล้ว");
            await Promise.all([reloadPayments(), reloadBills()]);
        } catch (err) {
            alert(err.message || "ไม่สามารถปฏิเสธรายการได้");
        }
    }

    function render() {
        if (disposed) return;

        const state = collectionStore.getState();
        const bills = state.bills || [];

        const search = (
            root.querySelector("#collectionSearch")?.value ||
            state.searchTerm ||
            ""
        ).trim().toLowerCase();

        const status =
            root.querySelector("#collectionStatus")?.value ||
            state.statusFilter ||
            "all";

        const filtered = bills.filter((bill) => {
            const matchesSearch = [
                bill.CustomerCode,
                bill.CustomerName,
                bill.HouseNo,
                bill.BillID
            ].some((value) =>
                String(value ?? "").toLowerCase().includes(search)
            );

            const matchesStatus =
                status === "all" || bill.Status === status;

            return matchesSearch && matchesStatus;
        });

        const unpaidBills = bills.filter((bill) =>
            ["Unpaid", "Overdue"].includes(bill.Status)
        );

        const pendingBills = bills.filter(
            (bill) => bill.Status === "PendingVerification"
        );

        const totalAmount = unpaidBills.reduce(
            (sum, bill) => sum + Number(bill.Amount || 0),
            0
        );

        root.innerHTML = `
            <section class="collection-workspace">

                <header class="collection-header">
                    <div>
                        <h2>Collection</h2>
                        <p>จัดการรายการรับชำระค่าน้ำของลูกบ้าน</p>
                    </div>

                    <button
                        type="button"
                        id="collectionRefresh"
                        class="collection-btn collection-btn-secondary">
                        รีเฟรชข้อมูล
                    </button>
                </header>

                <div class="collection-kpis">

                    <article class="collection-card collection-card-unpaid">
                        <div class="collection-card-icon">▤</div>
                        <div>
                            <span>รอชำระ</span>
                            <strong>${unpaidBills.length}</strong>
                            <small>รายการ</small>
                        </div>
                    </article>

                    <article class="collection-card collection-card-total">
                        <div class="collection-card-icon">▤</div>
                        <div>
                            <span>ยอดเงินตามรายการ</span>
                            <strong>${money(totalAmount)}</strong>
                            <small>บาท</small>
                        </div>
                    </article>

                    <article class="collection-card collection-card-pending">
                        <div class="collection-card-icon">◷</div>
                        <div>
                            <span>รอตรวจสอบ</span>
                            <strong>${pendingBills.length}</strong>
                            <small>รายการ</small>
                        </div>
                    </article>

                </div>

                <section class="collection-verification-section">
                    <div class="collection-verification-heading">
                        <div>
                            <h3>ตรวจสอบการชำระเงิน QR</h3>
                            <p>รายการที่ลูกบ้านชำระผ่าน QR และรอ Admin ตรวจสอบ</p>
                        </div>
                        <button type="button" id="refreshQrPayments"
                            class="collection-btn collection-btn-secondary">
                            รีเฟรชรายการ QR
                        </button>
                    </div>

                    ${paymentLoading
                        ? `<p class="collection-message">กำลังโหลดรายการ QR...</p>`
                        : payments.length
                            ? `
                                <div class="collection-table-wrap">
                                    <table class="collection-table">
                                        <thead>
                                            <tr>
                                                <th>Payment ID</th>
                                                <th>รหัสลูกบ้าน</th>
                                                <th>ชื่อลูกบ้าน</th>
                                                <th>Bill ID</th>
                                                <th>วันที่ชำระ</th>
                                                <th>ยอดเงิน (บาท)</th>
                                                <th>สถานะ</th>
                                                <th>ตรวจสอบ</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${payments.map((payment) => `
                                                <tr>
                                                    <td>${escapeHTML(payment.PaymentID)}</td>
                                                    <td>${escapeHTML(payment.CustomerCode || "-")}</td>
                                                    <td>${escapeHTML(payment.CustomerName || "-")}</td>
                                                    <td>${escapeHTML(payment.BillID)}</td>
                                                    <td>${escapeHTML(formatPaymentDate(payment.PaymentDate))}</td>
                                                    <td class="collection-money">${money(payment.Amount)}</td>
                                                    <td><span class="collection-status status-Pending">รอตรวจสอบ</span></td>
                                                    <td>
                                                        <div class="collection-verification-actions">
                                                            <button type="button"
                                                                class="collection-btn collection-btn-secondary"
                                                                data-view-slip="${escapeHTML(payment.PaymentID)}">
                                                                ดูสลิป
                                                            </button>
                                                            <button type="button"
                                                                class="collection-btn collection-btn-primary"
                                                                data-approve-payment="${escapeHTML(payment.PaymentID)}">
                                                                อนุมัติ
                                                            </button>
                                                            <button type="button"
                                                                class="collection-btn collection-btn-danger"
                                                                data-reject-payment="${escapeHTML(payment.PaymentID)}">
                                                                ปฏิเสธ
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            `).join("")}
                                        </tbody>
                                    </table>
                                </div>
                            `
                            : `<p class="collection-empty">ไม่มีรายการ QR ที่รอการตรวจสอบ</p>`
                    }
                </section>

                <div class="collection-content">

                    <div class="collection-main">

                        <div class="collection-toolbar">
                            <input
                                id="collectionSearch"
                                type="search"
                                placeholder="ค้นหารหัสลูกบ้าน ชื่อ บ้านเลขที่ หรือ BillID"
                                value="${escapeHTML(search)}">

                            <select id="collectionStatus">
                                <option value="all" ${status === "all" ? "selected" : ""}>
                                    ทุกสถานะ
                                </option>
                                <option value="Unpaid" ${status === "Unpaid" ? "selected" : ""}>
                                    รอชำระ
                                </option>
                                <option value="PendingVerification" ${status === "PendingVerification" ? "selected" : ""}>
                                    รอตรวจสอบ
                                </option>
                                <option value="Overdue" ${status === "Overdue" ? "selected" : ""}>
                                    เกินกำหนด
                                </option>
                                <option value="Paid" ${status === "Paid" ? "selected" : ""}>
                                    ชำระแล้ว
                                </option>
                                <option value="Cancelled" ${status === "Cancelled" ? "selected" : ""}>
                                    ยกเลิก
                                </option>
                            </select>
                        </div>

                        ${state.loading
                            ? `<p class="collection-message">กำลังโหลดข้อมูล...</p>`
                            : ""}

                        ${state.error
                            ? `<p class="collection-error">${escapeHTML(state.error)}</p>`
                            : ""}

                        <div class="collection-table-wrap">
                            <table class="collection-table">
                                <thead>
                                    <tr>
                                        <th>BillID</th>
                                        <th>รหัสลูกบ้าน</th>
                                        <th>ชื่อลูกบ้าน</th>
                                        <th>บ้านเลขที่</th>
                                        <th>เดือนที่เรียกเก็บ</th>
                                        <th>ยอดเงิน (บาท)</th>
                                        <th>สถานะบิล</th>
                                        <th>การดำเนินการ</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    ${filtered.length
                                        ? filtered.map((bill) => `
                                            <tr class="${String(selectedBillId) === String(bill.BillID) ? "collection-row-selected" : ""}">
                                                <td>${escapeHTML(bill.BillID)}</td>
                                                <td>${escapeHTML(bill.CustomerCode)}</td>
                                                <td>${escapeHTML(bill.CustomerName)}</td>
                                                <td>${escapeHTML(bill.HouseNo || "-")}</td>
                                                <td>
                                                    ${escapeHTML(
                                                        bill.BillingMonth
                                                            ? String(bill.BillingMonth).slice(0, 10)
                                                            : "-"
                                                    )}
                                                </td>
                                                <td class="collection-money">
                                                    ${money(bill.Amount)}
                                                </td>
                                                <td>
                                                    <span class="collection-status status-${escapeHTML(bill.Status)}">
                                                        ${escapeHTML(statusLabel[bill.Status] || bill.Status)}
                                                    </span>
                                                </td>
                                                <td>
                                                    ${["Unpaid", "Overdue"].includes(bill.Status)
                                                        ? `
                                                            <button
                                                                type="button"
                                                                class="collection-btn collection-btn-primary"
                                                                data-pay-id="${escapeHTML(bill.BillID)}">
                                                                ฿ บันทึกรับชำระ
                                                            </button>
                                                        `
                                                        : `
                                                            <span class="collection-muted">
                                                                ${bill.Status === "PendingVerification"
                                                                    ? "รอตรวจสอบ"
                                                                    : bill.Status === "Paid"
                                                                        ? "ดำเนินการแล้ว"
                                                                        : "ไม่มีรายการ"}
                                                            </span>
                                                        `
                                                    }
                                                </td>
                                            </tr>
                                        `).join("")
                                        : `
                                            <tr>
                                                <td colspan="8" class="collection-empty">
                                                    ${state.loading
                                                        ? "กำลังโหลดข้อมูล"
                                                        : "ไม่พบบิลที่ตรงกับเงื่อนไข"}
                                                </td>
                                            </tr>
                                        `
                                    }
                                </tbody>
                            </table>
                        </div>

                    </div>

                    <aside
                        id="collectionPaymentPanel"
                        class="collection-payment-panel">
                    </aside>

                </div>

            </section>
        `;

        bindEvents();

        if (selectedBillId !== null) {
            renderPaymentForm(selectedBillId);
        }
    }

    function renderPaymentForm(billId) {
        const state = collectionStore.getState();

        const bill = (state.bills || []).find(
            (item) => String(item.BillID) === String(billId)
        );

        const panel = root.querySelector("#collectionPaymentPanel");

        if (!panel) return;

        if (!bill) {
            panel.innerHTML = `
                <div class="collection-panel-empty">
                    <div class="collection-panel-empty-icon">▤</div>
                    <h3>บันทึกรับชำระเงิน</h3>
                    <p>เลือกรายการบิลจากตารางเพื่อเริ่มบันทึกการชำระเงิน</p>
                </div>
            `;
            return;
        }

        if (!["Unpaid", "Overdue"].includes(bill.Status)) {
            panel.innerHTML = `
                <div class="collection-panel-empty">
                    <h3>ไม่สามารถบันทึกรายการนี้ได้</h3>
                    <p>บิลนี้ไม่ได้อยู่ในสถานะที่สามารถรับชำระได้</p>
                    <button type="button"
                        id="collectionClosePanel"
                        class="collection-btn collection-btn-secondary">
                        ปิด
                    </button>
                </div>
            `;

            panel.querySelector("#collectionClosePanel")
                ?.addEventListener("click", () => {
                    selectedBillId = null;
                    savedMessage = "";
                    render();
                });

            return;
        }

        panel.innerHTML = `
            <div class="collection-panel-header">
                <div class="collection-panel-title">
                    <span class="collection-panel-icon">▣</span>
                    <h3>บันทึกรับชำระเงิน</h3>
                </div>

                <button
                    type="button"
                    id="collectionClosePanel"
                    class="collection-panel-close"
                    aria-label="ปิด">
                    ×
                </button>
            </div>

            <div class="collection-bill-summary">

                <div class="collection-summary-row">
                    <span>BillID</span>
                    <strong>${escapeHTML(bill.BillID)}</strong>
                </div>

                <div class="collection-summary-row">
                    <span>รหัสลูกบ้าน</span>
                    <strong>${escapeHTML(bill.CustomerCode)}</strong>
                </div>

                <div class="collection-summary-row">
                    <span>ชื่อลูกบ้าน</span>
                    <strong>${escapeHTML(bill.CustomerName)}</strong>
                </div>

                <div class="collection-summary-row">
                    <span>บ้านเลขที่</span>
                    <strong>${escapeHTML(bill.HouseNo || "-")}</strong>
                </div>

                <div class="collection-summary-row">
                    <span>เดือนที่เรียกเก็บ</span>
                    <strong>
                        ${escapeHTML(
                            bill.BillingMonth
                                ? String(bill.BillingMonth).slice(0, 10)
                                : "-"
                        )}
                    </strong>
                </div>

                <div class="collection-summary-amount">
                    <span>ยอดเงินที่ต้องชำระ</span>
                    <strong>${money(bill.Amount)} บาท</strong>
                </div>

            </div>

            ${savedMessage
                ? `
                    <div class="collection-success">
                        <strong>✓ บันทึกรายการสำเร็จ</strong>
                        <p>${escapeHTML(savedMessage)}</p>
                    </div>
                `
                : `
                    <form id="collectionPaymentForm">

                        <div class="collection-form-group">
                            <label>วิธีการชำระเงิน <span>*</span></label>

                            <div class="collection-method-options">
                                <label class="collection-method-option active">
                                    <input
                                        type="radio"
                                        name="PaymentMethod"
                                        value="Cash"
                                        checked>
                                    <span class="collection-method-icon">▣</span>
                                    <span>เงินสด</span>
                                </label>

                                <label class="collection-method-option">
                                    <input
                                        type="radio"
                                        name="PaymentMethod"
                                        value="QR">
                                    <span class="collection-method-icon">▦</span>
                                    <span>QR Payment</span>
                                </label>
                            </div>
                        </div>

                        <div class="collection-form-group">
                            <label for="collectionPaymentDate">
                                วันที่รับชำระ <span>*</span>
                            </label>

                            <input
                                id="collectionPaymentDate"
                                name="PaymentDate"
                                type="date"
                                value="${getLocalDate()}"
                                required>
                        </div>

                        <div class="collection-form-group">
                            <label for="collectionPaymentAmount">
                                จำนวนเงินที่รับ (บาท) <span>*</span>
                            </label>

                            <input
                                id="collectionPaymentAmount"
                                name="Amount"
                                type="number"
                                min="0.01"
                                step="0.01"
                                value="${Number(bill.Amount)}"
                                required>
                        </div>

                        <div class="collection-form-group">
                            <label for="collectionTransactionRef">
                                เลขอ้างอิงธุรกรรม (ถ้ามี)
                            </label>

                            <input
                                id="collectionTransactionRef"
                                name="TransactionRef"
                                type="text"
                                maxlength="100"
                                placeholder="ระบุเลขอ้างอิงธุรกรรม">
                        </div>

                        <div class="collection-form-group">
                            <label for="collectionSlipPath">
                                ตำแหน่งไฟล์หลักฐาน (ถ้ามี)
                            </label>

                            <input
                                id="collectionSlipPath"
                                name="SlipPath"
                                type="text"
                                maxlength="500"
                                placeholder="ระบุที่อยู่ไฟล์หลักฐาน">
                        </div>

                        <div class="collection-form-group">
                            <label for="collectionRemark">
                                หมายเหตุ (ถ้ามี)
                            </label>

                            <textarea
                                id="collectionRemark"
                                name="Remark"
                                rows="3"
                                maxlength="255"
                                placeholder="ระบุหมายเหตุเพิ่มเติม"></textarea>
                        </div>

                        <div class="collection-warning">
                            <strong>หมายเหตุ</strong>
                            <p>
                                การบันทึกนี้จะสร้างรายการชำระเงินสถานะรอตรวจสอบ
                                ยังไม่ถือว่าชำระเงินสำเร็จ
                            </p>
                        </div>

                        <div class="collection-form-actions">
                            <button
                                type="button"
                                id="collectionCancelPayment"
                                class="collection-btn collection-btn-secondary">
                                ยกเลิก
                            </button>

                            <button
                                type="submit"
                                id="collectionSubmitPayment"
                                class="collection-btn collection-btn-primary">
                                ✓ ยืนยันบันทึกการชำระ
                            </button>
                        </div>

                        <p
                            id="collectionPaymentMessage"
                            class="collection-payment-message"
                            role="status">
                        </p>

                    </form>
                `
            }
        `;

        panel.querySelector("#collectionClosePanel")
            ?.addEventListener("click", () => {
                selectedBillId = null;
                savedMessage = "";
                render();
            });

        panel.querySelector("#collectionCancelPayment")
            ?.addEventListener("click", () => {
                selectedBillId = null;
                savedMessage = "";
                render();
            });

        const methodInputs = panel.querySelectorAll(
            'input[name="PaymentMethod"]'
        );

        methodInputs.forEach((input) => {
            input.addEventListener("change", () => {
                panel.querySelectorAll(".collection-method-option")
                    .forEach((option) => {
                        option.classList.toggle(
                            "active",
                            option.querySelector("input")?.checked || false
                        );
                    });
            });
        });

        panel.querySelector("#collectionPaymentForm")
            ?.addEventListener("submit", async (event) => {
                event.preventDefault();

                const form = event.currentTarget;
                const submitButton = panel.querySelector(
                    "#collectionSubmitPayment"
                );

                const message = panel.querySelector(
                    "#collectionPaymentMessage"
                );

                const payload = {
                    BillID: bill.BillID,
                    PaymentDate: form.PaymentDate.value,
                    Amount: Number(form.Amount.value),
                    PaymentMethod: form.PaymentMethod.value,
                    TransactionRef:
                        form.TransactionRef.value.trim() || null,
                    SlipPath:
                        form.SlipPath.value.trim() || null,
                    Remark:
                        form.Remark.value.trim() || null
                };

                if (!payload.PaymentDate) {
                    message.textContent = "กรุณาเลือกวันที่รับชำระ";
                    return;
                }

                if (
                    !Number.isFinite(payload.Amount) ||
                    payload.Amount <= 0
                ) {
                    message.textContent =
                        "กรุณาระบุจำนวนเงินให้ถูกต้อง";
                    return;
                }

                if (
                    Math.abs(
                        payload.Amount - Number(bill.Amount)
                    ) > 0.001
                ) {
                    message.textContent =
                        "จำนวนเงินต้องตรงกับยอดที่ต้องชำระ";
                    return;
                }

                submitButton.disabled = true;
                message.textContent = "กำลังบันทึกรายการ...";

                try {
                    const result = await receivePayment(payload);

                    if (!result?.success) {
                        throw new Error(
                            result?.message ||
                            "บันทึกรายการไม่สำเร็จ"
                        );
                    }

                    savedMessage =
                        "รายการชำระเงินถูกบันทึกแล้ว และอยู่ระหว่างรอตรวจสอบ";

                    await reloadBills();

                    if (disposed) return;

                    render();
                } catch (err) {
                    message.textContent =
                        err.message ||
                        "ไม่สามารถบันทึกรายการได้";

                    submitButton.disabled = false;
                }
            });
    }

    function bindEvents() {
        root.querySelector("#collectionRefresh")
            ?.addEventListener("click", reloadBills);

        root.querySelector("#collectionSearch")
            ?.addEventListener("input", (event) => {
                const value = event.target.value;

                collectionStore.setState({
                    searchTerm: value
                });

                const cursorPosition = event.target.selectionStart;

                render();

                const input = root.querySelector("#collectionSearch");

                input?.focus();
                input?.setSelectionRange(
                    cursorPosition,
                    cursorPosition
                );
            });

        root.querySelector("#collectionStatus")
            ?.addEventListener("change", (event) => {
                collectionStore.setState({
                    statusFilter: event.target.value
                });

                render();
            });

        root.querySelectorAll("[data-pay-id]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    selectedBillId = button.dataset.payId;
                    savedMessage = "";
                    render();
                });
            });

        root.querySelector("#refreshQrPayments")
            ?.addEventListener("click", reloadPayments);

        root.querySelectorAll("[data-view-slip]")
            .forEach((button) => {
                button.addEventListener("click", () =>
                    showPaymentSlip(button.dataset.viewSlip)
                );
            });

        root.querySelectorAll("[data-approve-payment]")
            .forEach((button) => {
                button.addEventListener("click", () =>
                    handleApprovePayment(button.dataset.approvePayment)
                );
            });

        root.querySelectorAll("[data-reject-payment]")
            .forEach((button) => {
                button.addEventListener("click", () =>
                    handleRejectPayment(button.dataset.rejectPayment)
                );
            });
    }

    render();

    unsubscribe = collectionStore.subscribe(() => {
        // ใช้การ render จาก action ของโมดูลโดยตรง
    });

    reloadBills();
    reloadPayments();

    return () => {
        disposed = true;
        unsubscribe?.();
        closePaymentSlip();
        root.innerHTML = "";
    };
}
