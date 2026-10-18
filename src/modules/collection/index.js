
import {
    loadCollectionBills
} from "../../js/services/collectionService.js";

import {
    collectionStore
} from "../../js/state/store.js";

import {
    receivePayment
} from "../../api/paymentApi.js";

import "./collection.css";

export function mountCollectionModule(root) {
    let disposed = false;
    let unsubscribe = null;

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

        const totalAmount = filtered.reduce(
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
                    <button type="button" id="collectionRefresh"
                        class="collection-btn collection-btn-secondary">
                        รีเฟรชข้อมูล
                    </button>
                </header>

                <div class="collection-kpis">
                    <article class="collection-card">
                        <span>บิลที่ต้องติดตาม</span>
                        <strong>${filtered.length}</strong>
                        <small>รายการ</small>
                    </article>
                    <article class="collection-card">
                        <span>ยอดเงินตามรายการ</span>
                        <strong>${money(totalAmount)}</strong>
                        <small>บาท</small>
                    </article>
                </div>

                <div class="collection-toolbar">
                    <input id="collectionSearch"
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
                                    <tr>
                                        <td>${escapeHTML(bill.BillID)}</td>
                                        <td>${escapeHTML(bill.CustomerCode)}</td>
                                        <td>${escapeHTML(bill.CustomerName)}</td>
                                        <td>${escapeHTML(bill.HouseNo || "-")}</td>
                                        <td>${escapeHTML(
                                            bill.BillingMonth
                                                ? String(bill.BillingMonth).slice(0, 10)
                                                : "-"
                                        )}</td>
                                        <td class="collection-money">
                                            ${money(bill.Amount)}
                                        </td>
                                        <td>
                                            <span class="collection-status status-${escapeHTML(bill.Status)}">
                                                ${escapeHTML(statusLabel[bill.Status] || bill.Status)}
                                            </span>
                                        </td>
                                        <td>
                                            ${bill.Status === "Unpaid" ||
                                              bill.Status === "Overdue"
                                                ? `<button type="button"
                                                    class="collection-btn collection-btn-primary"
                                                    data-pay-id="${escapeHTML(bill.BillID)}">
                                                    บันทึกรับชำระ
                                                  </button>`
                                                : `<span class="collection-muted">รอดำเนินการ</span>`
                                            }
                                        </td>
                                    </tr>
                                `).join("")
                                : `<tr><td colspan="8" class="collection-empty">
                                    ${state.loading
                                        ? "กำลังโหลดข้อมูล"
                                        : "ไม่พบบิลที่ตรงกับเงื่อนไข"}
                                   </td></tr>`
                            }
                        </tbody>
                    </table>
                </div>

                <div id="collectionPaymentPanel"></div>
            </section>
        `;

        bindEvents();
    }

    function openPaymentForm(billId) {
        const state = collectionStore.getState();

        const bill = (state.bills || []).find(
            (item) => String(item.BillID) === String(billId)
        );

        if (!bill) {
            alert("ไม่พบข้อมูลบิลที่เลือก");
            return;
        }

        const panel = root.querySelector("#collectionPaymentPanel");
        if (!panel) return;

        panel.innerHTML = `
            <form id="collectionPaymentForm" class="collection-payment-form">
                <h3>บันทึกรายการชำระเงิน</h3>
                <p>BillID: <strong>${escapeHTML(bill.BillID)}</strong></p>
                <p>ลูกบ้าน: ${escapeHTML(bill.CustomerName)}</p>
                <p>ยอดที่ต้องชำระ: <strong>${money(bill.Amount)} บาท</strong></p>

                <label for="collectionPaymentAmount">จำนวนเงินที่รับ (บาท)</label>
                <input id="collectionPaymentAmount"
                    name="Amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value="${Number(bill.Amount)}">

                <label for="collectionPaymentMethod">วิธีชำระ</label>
                <select id="collectionPaymentMethod" name="PaymentMethod">
                    <option value="Cash">เงินสด</option>
                    <option value="QR">QR Payment</option>
                </select>

                <label for="collectionTransactionRef">เลขอ้างอิงธุรกรรม (ถ้ามี)</label>
                <input id="collectionTransactionRef"
                    name="TransactionRef"
                    maxlength="100">

                <label for="collectionSlipPath">ตำแหน่งไฟล์หลักฐาน (ถ้ามี)</label>
                <input id="collectionSlipPath"
                    name="SlipPath"
                    maxlength="500">

                <label for="collectionRemark">หมายเหตุ (ถ้ามี)</label>
                <input id="collectionRemark"
                    name="Remark"
                    maxlength="255">

                <p class="collection-warning">
                    การบันทึกนี้จะสร้างรายการสถานะรอตรวจสอบ
                    ยังไม่ถือว่าชำระสำเร็จ
                </p>

                <div class="collection-form-actions">
                    <button type="submit"
                        class="collection-btn collection-btn-primary">
                        บันทึกรายการ
                    </button>
                    <button type="button"
                        id="collectionCancelPayment"
                        class="collection-btn collection-btn-secondary">
                        ยกเลิก
                    </button>
                </div>
                <p id="collectionPaymentMessage" role="status"></p>
            </form>
        `;

        panel.scrollIntoView({ behavior: "smooth", block: "start" });

        panel.querySelector("#collectionCancelPayment")
            .addEventListener("click", () => {
                panel.innerHTML = "";
            });

        panel.querySelector("#collectionPaymentForm")
            .addEventListener("submit", async (event) => {
                event.preventDefault();

                const form = event.currentTarget;
                const submitButton = form.querySelector('[type="submit"]');
                const message = panel.querySelector("#collectionPaymentMessage");

                const payload = {
                    BillID: bill.BillID,
                    Amount: Number(form.Amount.value),
                    PaymentMethod: form.PaymentMethod.value,
                    TransactionRef: form.TransactionRef.value.trim() || null,
                    SlipPath: form.SlipPath.value.trim() || null,
                    Remark: form.Remark.value.trim() || null
                };

                if (!Number.isFinite(payload.Amount) || payload.Amount <= 0) {
                    message.textContent = "กรุณาระบุจำนวนเงินให้ถูกต้อง";
                    return;
                }

                submitButton.disabled = true;
                message.textContent = "กำลังบันทึกรายการ...";

                try {
                    const result = await receivePayment(payload);

                    if (!result?.success) {
                        throw new Error(
                            result?.message || "บันทึกรายการไม่สำเร็จ"
                        );
                    }

                    message.textContent =
                        "บันทึกรายการแล้ว สถานะรอตรวจสอบ";

                    await reloadBills();

                    const refreshedPanel =
                        root.querySelector("#collectionPaymentPanel");

                    if (refreshedPanel) {
                        refreshedPanel.innerHTML = `
                            <p class="collection-success">
                                บันทึกรายการชำระแล้ว และรอการตรวจสอบ
                            </p>
                        `;
                    }
                } catch (err) {
                    message.textContent =
                        err.message || "ไม่สามารถบันทึกรายการได้";
                    submitButton.disabled = false;
                }
            });
    }

    function bindEvents() {
        root.querySelector("#collectionRefresh")
            ?.addEventListener("click", reloadBills);

        root.querySelector("#collectionSearch")
            ?.addEventListener("input", (event) => {
                collectionStore.setState({
                    searchTerm: event.target.value
                });
                render();
                const input = root.querySelector("#collectionSearch");
                input?.focus();
                input?.setSelectionRange(
                    input.value.length,
                    input.value.length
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
                    openPaymentForm(button.dataset.payId);
                });
            });
    }

    render();

    unsubscribe = collectionStore.subscribe(() => {
        // Rendering is handled by the module's explicit actions.
    });

    reloadBills();

    return () => {
        disposed = true;
        unsubscribe?.();
        root.innerHTML = "";
    };
}
