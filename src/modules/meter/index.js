// src/modules/meter/index.js
// Smart Village - Meter Reading Workspace

import { navigate } from "../../js/router.js";

import {
    loadMeterReadings,
    setSearchTerm
} from "../../js/services/meterService.js";

import {
    generateBilling
} from "../../js/services/billingService.js";

import {
    meterStore
} from "../../js/state/store.js";

import { bindFilterEvents }
    from "./workspace/filterEvents.js";

import { bindReadingEvents }
    from "./workspace/readingEvents.js";

import { bindAIReadingEvents }
    from "./workspace/workspaceEvents.js";

import { renderWorkspaceHeader }
    from "./workspace/workspaceHeader.js";

import { renderWorkspaceProgress }
    from "./workspace/workspaceProgress.js";

import { renderWorkspaceToolbar }
    from "./workspace/workspaceToolbar.js";

import { renderWorkspaceGrid }
    from "./workspace/workspaceGrid.js";

import "./meterWorkspace.css";


// =========================================================
// Smart Village - Live Meter Reading
// =========================================================
//
// ตุลาคม 2569
// = First Live Month
// = Baseline Reading
// = ไม่มี PreviousReading
// = ไม่มี UsageUnit
// = ยังไม่สร้าง Bill
//
// พฤศจิกายน 2569 เป็นต้นไป
// = PreviousReading มาจากเดือนก่อนหน้า
// = CurrentReading มาจากเดือนปัจจุบัน
// = UsageUnit = Current - Previous
// = Amount = UsageUnit × 6
//
// =========================================================

const FIRST_LIVE_MONTH = "2026-10";


// =========================================================
// Mount Meter Module
// =========================================================

export function mountMeterModule(root) {

    let gridContainer = null;


    // =====================================================
    // Initial Load
    // =====================================================

    async function initialize() {

        try {

            const state =
                meterStore.getState();

            const month =
                state.monthFilter ||
                FIRST_LIVE_MONTH;

            await loadMeterReadings(month);

        }

        catch (err) {

            console.error(
                "Meter module initialization error:",
                err
            );

        }

    }


    // =====================================================
    // Render
    // =====================================================

    function render() {

        const state =
            meterStore.getState();


        // -----------------------------------------------
        // สร้างหน้า Meter ใหม่ทั้งหมด
        // -----------------------------------------------

        root.innerHTML = `

            <div class="meter-workspace">

                ${renderWorkspaceHeader(state)}

                ${renderWorkspaceProgress(state)}

                ${renderWorkspaceToolbar(state)}

                <div
                    id="meterGridContainer"
                ></div>

            </div>

        `;


        // -----------------------------------------------
        // Grid Container
        // -----------------------------------------------

        gridContainer =
            document.getElementById(
                "meterGridContainer"
            );


        // -----------------------------------------------
        // Render Grid
        // -----------------------------------------------

        renderGrid();


        // -----------------------------------------------
        // Bind Events
        // -----------------------------------------------

        bindEvents();

    }


    // =====================================================
    // Render Grid
    // =====================================================

    function renderGrid() {

        if (!gridContainer) {
            return;
        }


        const state =
            meterStore.getState();


        gridContainer.innerHTML =
            renderWorkspaceGrid(state);


        // -----------------------------------------------
        // Reading Events
        // -----------------------------------------------

        bindReadingEvents();


        // -----------------------------------------------
        // AI / OCR Events
        // -----------------------------------------------

        bindAIReadingEvents();

    }


    // =====================================================
    // Events
    // =====================================================

    function bindEvents() {


        // =================================================
        // Search
        // =================================================

        document
            .getElementById("meterSearch")
            ?.addEventListener(
                "input",
                (e) => {

                    setSearchTerm(
                        e.target.value
                    );

                }
            );


        // =================================================
        // Filter Events
        // =================================================

        bindFilterEvents();


        // =================================================
        // Month Filter
        // =================================================

        document
            .getElementById("monthFilter")
            ?.addEventListener(
                "change",
                async (e) => {

                    const month =
                        e.target.value;

                    if (!month) {
                        return;
                    }


                    try {

                        await loadMeterReadings(
                            month
                        );

                    }

                    catch (err) {

                        console.error(
                            "Month loading error:",
                            err
                        );

                    }

                }
            );


        // =================================================
        // Create / Open Next Month
        // =================================================

        document
            .getElementById("generateMonthBtn")
            ?.addEventListener(
                "click",
                async () => {

                    const state =
                        meterStore.getState();

                    const currentMonth =
                        state.monthFilter ||
                        FIRST_LIVE_MONTH;


                    // -------------------------------------
                    // คำนวณเดือนถัดไป
                    // -------------------------------------

                    const parts =
                        currentMonth
                            .split("-")
                            .map(Number);

                    let year = parts[0];
                    let month = parts[1];

                    month++;

                    if (month > 12) {

                        month = 1;
                        year++;

                    }


                    const nextMonth =
                        `${year}-${String(month).padStart(2, "0")}`;


                    // -------------------------------------
                    // ยืนยันการเปิดเดือน
                    // -------------------------------------

                    const confirmed =
                        confirm(
                            `ต้องการเปิดเดือน ${nextMonth} สำหรับบันทึกมิเตอร์หรือไม่?`
                        );


                    if (!confirmed) {
                        return;
                    }


                    const button =
                        document.getElementById(
                            "generateMonthBtn"
                        );


                    try {

                        // ---------------------------------
                        // Loading
                        // ---------------------------------

                        if (button) {

                            button.disabled = true;

                            button.innerHTML =
                                "⏳ กำลังเปิดเดือน...";

                        }


                        // ---------------------------------
                        // โหลด Workspace เดือนถัดไป
                        // ---------------------------------
                        //
                        // ไม่สร้าง Reading ปลอม
                        // Reading จะถูกสร้างเมื่อกดบันทึกจริง
                        //

                        await loadMeterReadings(
                            nextMonth
                        );


                    }

                    catch (err) {

                        console.error(
                            "Open next month error:",
                            err
                        );


                        alert(
                            err?.message ||
                            "ไม่สามารถเปิดเดือนใหม่ได้"
                        );

                    }

                    finally {

                        const currentButton =
                            document.getElementById(
                                "generateMonthBtn"
                            );


                        if (currentButton) {

                            currentButton.disabled =
                                false;

                            currentButton.innerHTML =
                                "➕ สร้างเดือนใหม่";

                        }

                    }

                }
            );


        // =================================================
        // Generate Bills
        // =================================================

        document
            .getElementById("generateBillBtn")
            ?.addEventListener(
                "click",
                async () => {


                    const month =
                        meterStore
                            .getState()
                            .monthFilter;


                    // -------------------------------------
                    // ต้องมีเดือน
                    // -------------------------------------

                    if (!month) {

                        alert(
                            "กรุณาเลือกเดือน"
                        );

                        return;

                    }


                    // -------------------------------------
                    // ตุลาคม 2569 ห้ามสร้าง Bill
                    // -------------------------------------

                    if (
                        month === FIRST_LIVE_MONTH
                    ) {

                        alert(
                            "ตุลาคม 2569 เป็นเดือนเริ่มต้นสำหรับบันทึกค่าเริ่มต้นของมิเตอร์ และยังไม่มีการเรียกเก็บค่าน้ำ"
                        );

                        return;

                    }


                    // -------------------------------------
                    // Confirm
                    // -------------------------------------

                    const confirmed =
                        confirm(
                            `ต้องการสร้างใบแจ้งหนี้ของเดือน ${month} ใช่หรือไม่?`
                        );


                    if (!confirmed) {
                        return;
                    }


                    const button =
                        document.getElementById(
                            "generateBillBtn"
                        );


                    try {

                        // ---------------------------------
                        // Loading
                        // ---------------------------------

                        if (button) {

                            button.disabled =
                                true;

                            button.innerHTML =
                                "⏳ กำลังสร้าง...";

                        }


                        // ---------------------------------
                        // Generate Billing
                        // ---------------------------------

                        await generateBilling(
                            month
                        );


                        // ---------------------------------
                        // Reload Meter Data
                        // ---------------------------------

                        await loadMeterReadings(
                            month
                        );


                        // ---------------------------------
                        // Success
                        // ---------------------------------

                        if (button) {

                            button.innerHTML =
                                "✅ สร้างบิลสำเร็จ";

                        }


                        // ---------------------------------
                        // Navigate Billing
                        // ---------------------------------

                        setTimeout(
                            () => {

                                navigate(
                                    "billing",
                                    { month }
                                );

                            },
                            800
                        );

                    }

                    catch (err) {

                        console.error(
                            "Generate billing error:",
                            err
                        );


                        alert(
                            err?.message ??
                            "สร้างใบแจ้งหนี้ไม่สำเร็จ"
                        );

                    }

                    finally {

                        setTimeout(
                            () => {

                                const currentButton =
                                    document.getElementById(
                                        "generateBillBtn"
                                    );


                                if (
                                    currentButton
                                ) {

                                    currentButton.disabled =
                                        false;

                                    currentButton.innerHTML =
                                        "🧾 Generate Bills";

                                }

                            },
                            1000
                        );

                    }

                }
            );

    }


    // =====================================================
    // Store Subscription
    // =====================================================

    const unsubscribe =
        meterStore.subscribe(
            (
                state,
                previousState
            ) => {


                // -----------------------------------------
                // Full Render
                // -----------------------------------------

                if (

                    state.readings !==
                        previousState.readings ||

                    state.loading !==
                        previousState.loading

                ) {

                    render();

                    return;

                }


                // -----------------------------------------
                // Grid Only
                // -----------------------------------------

                if (

                    state.filteredReadings !==
                        previousState.filteredReadings

                ) {

                    renderGrid();

                }

            }
        );


    // =====================================================
    // Initial Render
    // =====================================================

    render();


    // =====================================================
    // Load Data
    // =====================================================

    initialize();


    // =====================================================
    // Cleanup
    // =====================================================

    return () => {

        unsubscribe();

        gridContainer = null;

    };

}