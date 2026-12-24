// src/modules/billing/index.js
import {
    exportMonth58
} from "../../utils/mp210V22.js";

import {
    loadBills,
    setSearchTerm,
    setStatusFilter
} from "../../js/services/billingService.js";

import {
    billingStore
} from "../../js/state/store.js";

import {
    getNavigationState
} from "../../js/router.js";

import {
    renderBillingHeader
} from "./workspace/billingHeader.js";

import {
    renderBillingKPI
} from "./workspace/billingKPI.js";

import {
    renderBillingToolbar
} from "./workspace/billingToolbar.js";

import {
    renderBillingGrid
} from "./workspace/billingGrid.js";

import {
    openBillingDetailModal
} from "./workspace/billingDetailModal.js";

import "./billing.css";

import { fetchBillingDetail } from "../../api/billingApi.js";

// =====================================
// Mount Billing Module
// =====================================

export function mountBillingModule(root) {

    let gridContainer = null;


    // =====================================
    // Initial Load
    // =====================================

    async function initialize() {

        try {

            const navState =
                getNavigationState();

            if (navState?.month) {

                await loadBills(
                    navState.month
                );

            }

            else {

                await loadBills();

            }

        }

        catch (err) {

            console.error(
                "Billing Initialize Error:",
                err
            );

        }

    }


    // =====================================
    // Render Billing
    // =====================================

    function render() {

        const state =
            billingStore.getState();

        root.innerHTML = `

            <div class="billing-workspace">

                ${renderBillingHeader(state)}

                ${renderBillingKPI(state)}

                ${renderBillingToolbar(state)}

                <div
                    id="billingGridContainer"
                ></div>

            </div>

        `;


        gridContainer =
            root.querySelector(
                "#billingGridContainer"
            );


        renderGrid();

        bindEvents();

    }


    // =====================================
    // Render Grid
    // =====================================

    function renderGrid() {

        if (!gridContainer) {

            return;

        }


        const state =
            billingStore.getState();


        gridContainer.innerHTML =
            renderBillingGrid(state);

    }


    // =====================================
    // Load Billing Detail
    // =====================================

    
async function openBillingDetail(billId) {
    try {
        const result = await fetchBillingDetail(billId);

        if (!result.success) {
            alert(
                result.message ||
                "ไม่สามารถโหลดรายละเอียดใบแจ้งหนี้ได้"
            );
            return;
        }

        openBillingDetailModal(result.data);

    } catch (err) {
        console.error(
            "Billing Detail Error:",
            err
        );

        alert(
            "ไม่สามารถโหลดรายละเอียดใบแจ้งหนี้ได้"
        );
    }
}



    // =====================================
    // Export Billing PDF
    // =====================================

async function exportPDF() {
    try {
        const month = document
            .getElementById("billingMonth")
            ?.value;

        if (!month) {
            alert("กรุณาเลือกเดือน");
            return;
        }

        const state = billingStore.getState();

        const bills = state.bills ?? [];

        if (!bills.length) {
            alert("ไม่พบรายการบิลในเดือนที่เลือก");
            return;
        }

        // รวบรวม BillID และตัดรายการซ้ำ
        const allIds = bills
            .map(bill => bill.BillID)
            .filter(id => id !== null && id !== undefined)
            .map(id => String(id).trim())
            .filter(id => id !== "");

        const ids = [...new Set(allIds)];

        // ตรวจสอบรายการซ้ำ
        const duplicateIds = allIds.filter(
            (id, index) => allIds.indexOf(id) !== index
        );

        if (duplicateIds.length > 0) {
            console.warn(
                "[MP210 PDF] พบ BillID ซ้ำ:",
                [...new Set(duplicateIds)]
            );
        }

        console.log("[MP210 PDF] จำนวนบิลก่อนตัดซ้ำ:", allIds.length);
        console.log("[MP210 PDF] จำนวนบิลหลังตัดซ้ำ:", ids.length);
                

        if (!ids.length) {
            alert("ไม่พบเลขที่บิลสำหรับสร้าง PDF");
            return;
        }

        if (!confirm(`ต้องการสร้าง PDF จำนวน ${ids.length} บิล ใช่หรือไม่?`)) {
            return;
        }

        await exportMonth58(
            ids,

            async (billId) => {
                const result = await fetchBillingDetail(billId);

                console.log("ตรวจสอบสถานะบิล:", billId, result?.data?.Status);
                
                if (!result?.success || !result.data) {
                    throw new Error(
                        result?.message ||
                        `ไม่สามารถโหลดรายละเอียดบิล ${billId} ได้`
                    );
                }

                return result.data;
            },

            month,

            (message) => {
                console.log("[MP210 PDF]", message);
            }
        );

        alert("สร้างไฟล์ PDF เรียบร้อยแล้ว");

    } catch (err) {
        console.error("Export MP210 PDF Error:", err);

        alert(
            err.message ||
            "ไม่สามารถสร้างไฟล์ PDF ได้"
        );
    }
}


 // =====================================
 // Print Single Bill
 // =====================================

async function printSingleBill(billId) {
    try {
        if (!billId) {
            alert("ไม่พบรหัสใบแจ้งหนี้");
            return;
        }

        const state = billingStore.getState();

        const bill = (state.bills ?? []).find(
            item => String(item.BillID) === String(billId)
        );

        const month =
            bill?.BillingMonth ??
            state.monthFilter ??
            document.getElementById("billingMonth")?.value;

        if (!month) {
            alert("ไม่พบเดือนที่เรียกเก็บ");
            return;
        }

        if (!confirm("ต้องการพิมพ์ใบแจ้งหนี้รายการนี้ใช่หรือไม่?")) {
            return;
        }

        await exportMonth58(
            [billId],

            async (id) => {
                const result = await fetchBillingDetail(id);

                if (!result?.success || !result.data) {
                    throw new Error(
                        result?.message ||
                        `ไม่สามารถโหลดรายละเอียดบิล ${id} ได้`
                    );
                }

                return result.data;
            },

            month,

            (message) => {
                console.log("[MP210 Single PDF]", message);
            }
        );

        alert("สร้างใบแจ้งหนี้ PDF เรียบร้อยแล้ว");

    } catch (err) {
        console.error("Print Single Bill Error:", err);

        alert(
            err.message ||
            "ไม่สามารถสร้างใบแจ้งหนี้ PDF ได้"
        );
    }
}

    // =====================================
    // Events
    // =====================================

    function bindEvents() {

        // =================================
        // Search
        // =================================

        document
            .getElementById(
                "billingSearch"
            )
            ?.addEventListener(
                "input",
                (e) => {

                    setSearchTerm(
                        e.target.value
                    );

                }
            );


        // =================================
        // Month Filter
        // =================================

        document
            .getElementById(
                "billingMonth"
            )
            ?.addEventListener(
                "change",
                async (e) => {

                    try {

                        await loadBills(
                            e.target.value
                        );

                    }

                    catch (err) {

                        console.error(
                            "Load Billing Error:",
                            err
                        );

                    }

                }
            );


        // =================================
        // Status Filter
        // =================================

        document
            .getElementById(
                "billingStatus"
            )
            ?.addEventListener(
                "change",
                (e) => {

                    setStatusFilter(
                        e.target.value
                    );

                }
            );


        // =================================
        // Export PDF
        // =================================

        document
            .getElementById(
                "btnExportPDF"
            )
            ?.addEventListener(
                "click",
                exportPDF
            );


        
        // =================================
        // Billing Grid Actions
        // =================================

        if (gridContainer) {

            gridContainer.onclick = async (e) => {

                // ปุ่มพิมพ์ใบแจ้งหนี้รายบ้าน
                const printButton = e.target.closest(
                    ".btn-print-bill"
                );

                if (printButton) {

                    const billId = printButton.dataset.id;

                    if (!billId) return;

                    await printSingleBill(billId);

                    return;
                }

                // ปุ่มดูรายละเอียด
                const detailButton = e.target.closest(
                    ".btn-billing-detail"
                );

                if (detailButton) {

                    const billId = detailButton.dataset.id;

                    if (!billId) return;

                    await openBillingDetail(billId);
                }
            };

        }

    }


    // =====================================
    // Store Subscribe
    // =====================================

    const unsubscribe =
        billingStore.subscribe(

            (
                state,
                previousState
            ) => {


                // =================================
                // Data / Loading / Month Changed
                // =================================

                if (

                    state.bills !==
                        previousState.bills ||

                    state.loading !==
                        previousState.loading ||

                    state.monthFilter !==
                        previousState.monthFilter

                ) {

                    render();

                    return;

                }


                // =================================
                // Search / Status Filter Changed
                // =================================

                if (

                    state.filteredBills !==
                        previousState.filteredBills ||

                    state.searchTerm !==
                        previousState.searchTerm ||

                    state.statusFilter !==
                        previousState.statusFilter

                ) {

                    renderGrid();

                }

            }

        );


    // =====================================
    // Initial Render
    // =====================================

    render();


    // =====================================
    // Initial Data Load
    // =====================================

    initialize();


    // =====================================
    // Cleanup
    // =====================================

    return () => {

        unsubscribe();

    };

}