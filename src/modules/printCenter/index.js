import {
    hasDirectBleSupport,
    connectMP210Direct
} from "../../utils/mp210V22.js";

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
                    <option value="Unpaid">ค้างชำระ</option>
                    <option value="Paid">ชำระแล้ว</option>
                    <option value="PendingVerification">รอตรวจสอบ</option>
                    <option value="Overdue">เกินกำหนด</option>
                </select>
            </section>

            <section class="pc-action-bar">
                <div>
                    เลือกแล้ว <strong id="pcSelectedCount">0</strong> รายการ
                </div>

                <button type="button" id="pcPrintSelected" disabled>
                    พิมพ์รายการที่เลือก
                </button>
            </section>

            <div id="pcError" class="pc-error" hidden></div>

            <div id="pcGrid"></div>

            <div id="pcPrintProgress" class="pc-progress" hidden>
                <span id="pcProgressText">กำลังเตรียมพิมพ์...</span>
                <progress id="pcProgressBar" value="0" max="100"></progress>
            </div>

        </section>
    `;

    const grid = root.querySelector("#pcGrid");
    const search = root.querySelector("#pcSearch");
    const month = root.querySelector("#pcMonth");
    const status = root.querySelector("#pcStatus");
    const selectedCount = root.querySelector("#pcSelectedCount");
    const printButton = root.querySelector("#pcPrintSelected");

    let destroyed = false;

    function render() {
        if (destroyed) return;

        const state = printCenterStore.getState();

        grid.innerHTML = renderPrintCenterGrid(state);

        selectedCount.textContent =
            state.selectedBillIds.length;

        printButton.disabled =
            state.selectedBillIds.length === 0 ||
            state.printing;
    }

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

    const unsubscribe = printCenterStore.subscribe(() => {
        render();
    });

    search.addEventListener("input", event => {
        setPrintCenterSearch(event.target.value);
    });

    status.addEventListener("change", event => {
        setPrintCenterStatus(event.target.value);
    });

    month.addEventListener("change", async event => {
        try {
            await setPrintCenterMonth(event.target.value || null);
        } catch (error) {
            root.querySelector("#pcError").textContent =
                error.message;
            root.querySelector("#pcError").hidden = false;
        }
    });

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

    const connectButton = root.querySelector("#pcConnectPrinter");
    const printerStatus = root.querySelector("#pcPrinterStatus");

    connectButton.addEventListener("click", async () => {

        if (!hasDirectBleSupport()) {
            printerStatus.textContent =
                "เบราว์เซอร์ไม่รองรับ Bluetooth กรุณาเปิดผ่าน Bluefy";

            return;
        }

        connectButton.disabled = true;
        connectButton.textContent = "กำลังเชื่อมต่อ...";

        printerStatus.textContent =
            "กรุณาเลือกเครื่องพิมพ์ MP210";

        try {
            await connectMP210Direct();

            printerStatus.textContent =
                "เชื่อมต่อเครื่องพิมพ์ MP210 สำเร็จ";

            connectButton.textContent = "เชื่อมต่อแล้ว";

        } catch (error) {

            printerStatus.textContent =
                error.name === "NotFoundError"
                    ? "ยกเลิกการเลือกเครื่องพิมพ์"
                    : error.message || "เชื่อมต่อเครื่องพิมพ์ไม่สำเร็จ";

            connectButton.textContent = "ลองเชื่อมต่ออีกครั้ง";

        } finally {
            connectButton.disabled = false;
        }
    });

    printButton.addEventListener("click", () => {
        alert(
            "ขั้นตอนถัดไปเราจะเพิ่มระบบพิมพ์หลายบิลต่อเนื่อง"
        );
    });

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
            const errorBox = root.querySelector("#pcError");

            errorBox.textContent = error.message;
            errorBox.hidden = false;
        }
    }

    initialize();

    return () => {
        destroyed = true;
        unsubscribe();
    };
}
