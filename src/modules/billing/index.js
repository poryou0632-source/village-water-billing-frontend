// src/modules/billing/index.js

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

    async function openBillingDetail(
        billId
    ) {

        try {

            const response =
                await fetch(
                    `/api/billing/${encodeURIComponent(
                        billId
                    )}`
                );


            const result =
                await response.json();


            if (!result.success) {

                alert(
                    result.message ||
                    "ไม่สามารถโหลดรายละเอียดใบแจ้งหนี้ได้"
                );

                return;

            }


            openBillingDetailModal(
                result.data
            );

        }

        catch (err) {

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

    function exportPDF() {

        const month =
            document
                .getElementById(
                    "billingMonth"
                )
                ?.value;


        if (!month) {

            alert(
                "กรุณาเลือกเดือน"
            );

            return;

        }


        const url =
            `/api/billing/export/pdf?month=${encodeURIComponent(
                month
            )}`;


        window.open(
            url,
            "_blank"
        );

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
        // Billing Detail
        // =================================

        if (gridContainer) {

            gridContainer.onclick =
                async (e) => {

                    const button =
                        e.target.closest(
                            ".btn-billing-detail"
                        );


                    if (!button) {

                        return;

                    }


                    const billId =
                        button.dataset.id;


                    if (!billId) {

                        return;

                    }


                    await openBillingDetail(
                        billId
                    );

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