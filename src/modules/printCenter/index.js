import {
    hasDirectBleSupport,
    connectMP210Direct,
    outputBill,
    exportMonth58Preview
} from "../../utils/mp210V22.js";

import { fetchBillingDetail } from "../../api/billingApi.js";

import "./printCenter.css";

import { printCenterStore } from "./printCenterStore.js";

import {
    loadPrintCenterBills,
    setPrintCenterSearch,
    setPrintCenterStatus,
    setPrintCenterMonth
} from "./printCenterService.js";

import { renderPrintCenterGrid } from "./printCenterGrid.js";

export function mountPrintCenterModule(root) {
    if (!root) return;

    root.innerHTML = `
        <section class="print-center">

            <header class="pc-header">
                <div>
                    <h2>ศูนย์สั่งพิมพ์</h2>
                    <p>จัดการรายการบิลและสั่งพิมพ์ผ่านเครื่องพิมพ์ MP210</p>
                </div>
            </header>

            <section class="pc-printer-card">
                <div>
                    <span class="pc-printer-icon">🖨️</span>
                    <div>
                        <strong>เครื่องพิมพ์ MP210</strong>
                        <p id="pcPrinterStatus">ยังไม่ได้เชื่อมต่อเครื่องพิมพ์</p>
                    </div>
                </div>

                <button type="button" id="pcConnectPrinter">
                    เชื่อมต่อเครื่องพิมพ์
                </button>
            </section>

            <section class="pc-toolbar">
                <input
                    type="search"
                    id="pcSearch"
                    placeholder="ค้นหาเลขบิล รหัสลูกบ้าน ชื่อ หรือบ้านเลขที่"
                >

                <select id="pcMonth">
                    <option value="">ทุกเดือน</option>
                </select>

                <select id="pcStatus">
                    <option value="all">ทุกสถานะ</option>
                    <option value="Unpaid">ยังไม่ชำระ</option>
                    <option value="Paid">ชำระแล้ว</option>
                    <option value="PendingVerification">รอตรวจสอบ</option>
                    <option value="Overdue">ค้างชำระ</option>
                </select>
            </section>

            <section class="pc-action-bar">
                <div>
                    เลือกแล้ว <strong id="pcSelectedCount">0</strong> รายการ
                </div>

                <button type="button" id="pcPreviewSelected" disabled>
                    พิมพ์ใบแจ้งค่าน้ำ
                </button>
            </section>

            <div id="pcError" class="pc-error" hidden></div>

            <div id="pcGrid"></div>

            <div id="pcPrintProgress" class="pc-progress" hidden>
                <span id="pcProgressText">กำลังเตรียมพิมพ์...</span>
                <progress id="pcProgressBar" value="0" max="100"></progress>
            </div>

            <section id="pcPdfPreviewModal" class="pc-pdf-preview-modal" hidden>
                <div class="pc-pdf-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="pcPdfPreviewTitle">
                    <header class="pc-pdf-preview-header">
                        <div>
                            <h3 id="pcPdfPreviewTitle">ตัวอย่างใบแจ้งค่าน้ำ</h3>
                            <p id="pcPdfPreviewInfo">กำลังเตรียมเอกสาร...</p>
                        </div>
                        <button type="button" id="pcClosePreview" aria-label="ปิดตัวอย่าง">ปิด</button>
                    </header>
                    <div id="pcPdfPreviewLoading" class="pc-pdf-preview-loading">
                        กำลังสร้าง PDF รวมทุกบิล กรุณารอสักครู่...
                    </div>
                    <iframe id="pcPdfPreviewFrame" title="ตัวอย่าง PDF ใบแจ้งค่าน้ำ" hidden></iframe>
                    <div class="pc-pdf-preview-actions">
                        <button type="button" id="pcCancelPreview">กลับไปแก้ไขรายการ</button>
                        <button type="button" id="pcConfirmPrint" disabled>ยืนยันพิมพ์ใบแจ้งค่าน้ำ</button>
                    </div>
                </div>
            </section>

        </section>
    `;

    const grid = root.querySelector("#pcGrid");
    const search = root.querySelector("#pcSearch");
    const month = root.querySelector("#pcMonth");
    const status = root.querySelector("#pcStatus");
    const selectedCount = root.querySelector("#pcSelectedCount");
    const previewButton = root.querySelector("#pcPreviewSelected");
    const previewModal = root.querySelector("#pcPdfPreviewModal");
    const previewInfo = root.querySelector("#pcPdfPreviewInfo");
    const previewLoading = root.querySelector("#pcPdfPreviewLoading");
    const previewFrame = root.querySelector("#pcPdfPreviewFrame");
    const closePreviewButton = root.querySelector("#pcClosePreview");
    const cancelPreviewButton = root.querySelector("#pcCancelPreview");
    const confirmPrintButton = root.querySelector("#pcConfirmPrint");

    let previewObjectUrl = null;
    let previewBillIds = [];

    const errorBox = root.querySelector("#pcError");
    const progressBox = root.querySelector("#pcPrintProgress");
    const progressText = root.querySelector("#pcProgressText");
    const progressBar = root.querySelector("#pcProgressBar");

    const connectButton = root.querySelector("#pcConnectPrinter");
    const printerStatus = root.querySelector("#pcPrinterStatus");

    let destroyed = false;

    // =====================================
    // Render
    // =====================================

    function render() {
        if (destroyed) return;

        const state = printCenterStore.getState();

        grid.innerHTML = renderPrintCenterGrid(state);

        selectedCount.textContent =
            state.selectedBillIds.length;

        previewButton.disabled =
            state.selectedBillIds.length === 0 ||
            state.printing;
    }

    // =====================================
    // Month Options
    // =====================================

    function updateMonths(months, selectedMonth) {
        month.innerHTML = `
            <option value="">ทุกเดือน</option>
            ${months.map(item => {
                const value = typeof item === "string"
                    ? item
                    : item.month ?? item.BillingMonth ?? "";

                if (!value) return "";

                return `
                    <option value="${value}">
                        ${value}
                    </option>
                `;
            }).join("")}
        `;

        month.value = selectedMonth || "";
    }

    // =====================================
    // Selection
    // =====================================

    function handleSelection(id, checked) {
        const state = printCenterStore.getState();

        const ids = new Set(
            state.selectedBillIds.map(String)
        );

        if (checked) {
            ids.add(String(id));
        } else {
            ids.delete(String(id));
        }

        printCenterStore.setState({
            selectedBillIds: [...ids]
        });

        render();
    }

    // =====================================
    // Progress
    // =====================================

    function updateProgress(current, total, message) {
        if (destroyed) return;

        progressBox.hidden = false;
        progressText.textContent = message;

        progressBar.value = total > 0
            ? Math.round((current / total) * 100)
            : 0;
    }

    // =====================================
    // Store Subscription
    // =====================================

    const unsubscribe = printCenterStore.subscribe(() => {
        render();
    });

    // =====================================
    // Search / Filters
    // =====================================

    search.addEventListener("input", event => {
        setPrintCenterSearch(event.target.value);
    });

    status.addEventListener("change", event => {
        setPrintCenterStatus(event.target.value);
    });

    month.addEventListener("change", async event => {
        try {
            errorBox.hidden = true;
            errorBox.classList.remove("pc-error-cancelled");

            await setPrintCenterMonth(
                event.target.value || null
            );

        } catch (error) {
            errorBox.textContent = error.message;
            errorBox.hidden = false;
        }
    });

    // =====================================
    // Grid Selection
    // =====================================

    grid.addEventListener("change", event => {
        const checkbox = event.target;

        if (checkbox.id === "pcSelectAll") {
            const state = printCenterStore.getState();

            const ids = new Set(
                state.selectedBillIds.map(String)
            );

            for (const bill of state.filteredBills) {
                const id = String(bill.BillID);

                if (checkbox.checked) {
                    ids.add(id);
                } else {
                    ids.delete(id);
                }
            }

            printCenterStore.setState({
                selectedBillIds: [...ids]
            });

            return;
        }

        if (checkbox.classList.contains("pc-select-bill")) {
            handleSelection(
                checkbox.dataset.id,
                checkbox.checked
            );
        }
    });

    // =====================================
    // Bluetooth Connection
    // =====================================

    connectButton.addEventListener("click", async () => {
        if (!hasDirectBleSupport()) {
            printerStatus.textContent =
                "เบราว์เซอร์ไม่รองรับ Bluetooth กรุณาเปิดผ่าน Bluefy";

            return;
        }

        connectButton.disabled = true;
        connectButton.textContent = "กำลังเชื่อมต่อ...";

        printerStatus.textContent =
            "กำลังค้นหาเครื่องพิมพ์ MP210 กรุณาเลือกอุปกรณ์";

        try {
            await connectMP210Direct();

            printerStatus.textContent =
                "เชื่อมต่อเครื่องพิมพ์ MP210 สำเร็จ";

            connectButton.textContent = "เชื่อมต่อแล้ว";

        } catch (error) {
            const isCancelled =
                error.name === "NotFoundError" ||
                error.name === "AbortError" ||
                /cancelled|canceled/i.test(error.message || "");

            printerStatus.textContent = isCancelled
                ? "ยกเลิกการเลือกเครื่องพิมพ์"
                : error.message || "เชื่อมต่อเครื่องพิมพ์ไม่สำเร็จ";

            connectButton.textContent =
                "ลองเชื่อมต่ออีกครั้ง";

        } finally {
            connectButton.disabled = false;
        }
    });
    // =====================================
    // Print Selected Bills
    // =====================================

    async function handlePrintSelected() {
        const state = printCenterStore.getState();

        const billIds = [...state.selectedBillIds];

        if (billIds.length === 0 || state.printing) {
            return;
        }

        // ล้างข้อความแจ้งเตือนเดิม
        errorBox.hidden = true;
        errorBox.classList.remove("pc-error-cancelled");

        const results = {
            ...state.printResults
        };

        printCenterStore.setState({
            printing: true,
            printProgress: {
                current: 0,
                total: billIds.length
            },
            printResults: results
        });

        updateProgress(
            0,
            billIds.length,
            `กำลังเตรียมพิมพ์ ${billIds.length} รายการ...`
        );

        let completed = 0;
        let failedBillId = null;
        let failureMessage = "";
        let cancelled = false;

        try {
            // เชื่อมต่อเครื่องพิมพ์เพียงครั้งเดียวต่อรอบการพิมพ์
            printerStatus.textContent =
                "กำลังเชื่อมต่อเครื่องพิมพ์ MP210...";

            const characteristic = await connectMP210Direct();

            printerStatus.textContent =
                "เชื่อมต่อเครื่องพิมพ์ MP210 สำเร็จ";

            for (let i = 0; i < billIds.length; i++) {
                const billId = billIds[i];
                const key = String(billId);

                // ---------------------------------
                // Connecting
                // ---------------------------------

                results[key] = {
                    status: "connecting",
                    message: "กำลังเชื่อมต่อเครื่องพิมพ์..."
                };

                printCenterStore.setState({
                    printResults: { ...results }
                });

                updateProgress(
                    i,
                    billIds.length,
                    `กำลังเตรียมรายการที่ ${i + 1}/${billIds.length} (เลขที่บิล ${billId})`
                );

                
                // ---------------------------------
                // Load Bill + Print
                // ---------------------------------

                const result = await outputBill(
                    async () => {
                        const response = await fetchBillingDetail(billId);

                        if (
                            !response.success ||
                            !response.data ||
                            String(response.data.BillID) !== String(billId)
                        ) {
                            throw new Error(
                                `ไม่สามารถโหลดข้อมูลบิล ${billId} ได้`
                            );
                        }

                        return response.data;
                    },
                    false,
                    (message) => {
                        if (destroyed) return;

                        // เปลี่ยนสถานะเมื่อเริ่มส่งคำสั่งพิมพ์จริง
                        if (message === "กำลังพิมพ์ใบแจ้งค่าน้ำ...") {
                            results[key] = {
                                status: "printing",
                                message: "กำลังพิมพ์..."
                            };

                            printCenterStore.setState({
                                printResults: { ...results }
                            });

                            updateProgress(
                                i,
                                billIds.length,
                                `กำลังพิมพ์บิล ${billId} (${i + 1}/${billIds.length})`
                            );
                        }
                    },
                    characteristic
                );

                // ---------------------------------
                // Print Success
                // ---------------------------------

                results[key] = {
                    status: "success",
                    message: "พิมพ์สำเร็จ",
                    result,
                    printedAt: new Date().toISOString()
                };

                completed++;

                printCenterStore.setState({
                    printResults: { ...results },
                    printProgress: {
                        current: completed,
                        total: billIds.length
                    }
                });

                updateProgress(
                    completed,
                    billIds.length,
                    `พิมพ์สำเร็จ ${completed}/${billIds.length} รายการ`
                );
            }

            // ---------------------------------
            // All Bills Completed
            // ---------------------------------

            printCenterStore.setState({
                selectedBillIds: []
            });

            updateProgress(
                billIds.length,
                billIds.length,
                `พิมพ์สำเร็จครบ ${completed} รายการ`
            );

        } catch (error) {
            failedBillId = billIds[completed];

            failureMessage =
                error.message || "เกิดข้อผิดพลาดระหว่างพิมพ์";

            // ตรวจสอบการยกเลิก Bluetooth chooser
            cancelled =
                error.name === "NotFoundError" ||
                error.name === "AbortError" ||
                /cancelled|canceled/i.test(failureMessage);

            if (failedBillId !== undefined) {
                results[String(failedBillId)] = {
                    status: cancelled ? "cancelled" : "failed",
                    message: cancelled
                        ? "ยกเลิกการเลือกเครื่องพิมพ์"
                        : "พิมพ์ไม่สำเร็จ",
                    error: failureMessage,
                    failedAt: new Date().toISOString()
                };
            }

            // เก็บบิลที่ล้มเหลวและบิลที่ยังไม่ได้พิมพ์
            const remainingBillIds = billIds.slice(completed);

            printCenterStore.setState({
                printResults: { ...results },
                selectedBillIds: remainingBillIds
            });

            // แยกข้อความแจ้งเตือนตามประเภทเหตุการณ์
            errorBox.textContent = cancelled
                ? `ยกเลิกการเลือกเครื่องพิมพ์ที่บิล ${failedBillId ?? "-"} สามารถกดพิมพ์อีกครั้งได้`
                : `พิมพ์ไม่สำเร็จที่บิล ${failedBillId ?? "-"}: ${failureMessage}`;

            // เพิ่ม Class สีเหลืองเฉพาะกรณียกเลิก
            errorBox.classList.toggle(
                "pc-error-cancelled",
                cancelled
            );

            errorBox.hidden = false;

            updateProgress(
                completed,
                billIds.length,
                cancelled
                    ? `ยกเลิกการเชื่อมต่อเครื่องพิมพ์ สำเร็จ ${completed}/${billIds.length} รายการ`
                    : `หยุดการพิมพ์แล้ว สำเร็จ ${completed}/${billIds.length} รายการ`
            );

        } finally {
            printCenterStore.setState({
                printing: false
            });
        }
    }
    // =====================================
    // PDF Preview
    // =====================================

    function releasePreviewUrl() {
        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = null;
        }

        previewFrame.removeAttribute("src");
        previewFrame.hidden = true;
    }

    function closePreview() {
        previewModal.hidden = true;
        confirmPrintButton.disabled = true;
        releasePreviewUrl();
        previewBillIds = [];
    }

    async function openPdfPreview() {
        const state = printCenterStore.getState();
        const billIds = [...state.selectedBillIds];

        if (!billIds.length || state.printing) return;

        previewBillIds = billIds;
        previewModal.hidden = false;
        previewLoading.hidden = false;
        previewLoading.textContent = "กำลังสร้าง PDF รวมทุกบิล กรุณารอสักครู่...";
        previewInfo.textContent = `จำนวน ${billIds.length} บิล`;
        previewFrame.hidden = true;
        confirmPrintButton.disabled = true;
        previewButton.disabled = true;
        errorBox.hidden = true;

        releasePreviewUrl();

        try {
            const selectedMonth = state.monthFilter || "ทุกเดือน";

            const result = await exportMonth58Preview(
                billIds,
                async (billId) => {
                    const response = await fetchBillingDetail(billId);

                    if (
                        !response?.success ||
                        !response?.data ||
                        String(response.data.BillID) !== String(billId)
                    ) {
                        throw new Error(`ไม่สามารถโหลดข้อมูลบิล ${billId} เพื่อสร้าง PDF ได้`);
                    }

                    return response.data;
                },
                selectedMonth,
                (message) => {
                    if (!destroyed && !previewModal.hidden) {
                        previewLoading.textContent = message;
                    }
                }
            );

            if (destroyed || previewModal.hidden) return;

            previewObjectUrl = URL.createObjectURL(result.blob);
            previewFrame.src = previewObjectUrl;
            previewFrame.hidden = false;
            previewLoading.hidden = true;
            previewInfo.textContent = `เอกสารรวม ${result.billCount} บิล · ${result.fileName}`;
            confirmPrintButton.disabled = false;

        } catch (error) {
            previewLoading.hidden = false;
            previewLoading.textContent = error.message || "ไม่สามารถสร้าง PDF Preview ได้";
            previewInfo.textContent = "เกิดข้อผิดพลาด";
            confirmPrintButton.disabled = true;
        } finally {
            previewButton.disabled = printCenterStore.getState().printing ||
                printCenterStore.getState().selectedBillIds.length === 0;
        }
    }

    previewButton.addEventListener("click", openPdfPreview);
    closePreviewButton.addEventListener("click", closePreview);
    cancelPreviewButton.addEventListener("click", closePreview);

    confirmPrintButton.addEventListener("click", async () => {
        const currentIds = printCenterStore.getState().selectedBillIds.map(String);
        const previewIds = previewBillIds.map(String);

        if (!previewIds.length) return;

        if (currentIds.length !== previewIds.length ||
            currentIds.some((id, index) => id !== previewIds[index])) {
            previewInfo.textContent = "รายการที่เลือกเปลี่ยนไป กรุณาปิดหน้าต่างและสร้างตัวอย่าง PDF ใหม่";
            confirmPrintButton.disabled = true;
            return;
        }

        closePreview();
        await handlePrintSelected();
    });

    // =====================================
    // Initialize
    // =====================================

    async function initialize() {
        try {
            await loadPrintCenterBills();

            const state = printCenterStore.getState();

            updateMonths(
                state.months,
                state.monthFilter
            );

            month.value = state.monthFilter || "";

        } catch (error) {
            errorBox.textContent = error.message;
            errorBox.hidden = false;
        }
    }

    initialize();

    // =====================================
    // Cleanup
    // =====================================

    return () => {
        destroyed = true;
        releasePreviewUrl();
        unsubscribe();
    };
}