
 // src/modules/meter/index.js

import { navigate } from "../../js/router.js";

import {
    loadMeterReadings,
    generateNewMonth
} from "../../js/services/meterService.js";

import { generateBilling } from "../../js/services/billingService.js";

import { meterStore } from "../../js/state/store.js";

import { bindFilterEvents } from "./workspace/filterEvents.js";
import { bindSearchEvents } from "./workspace/searchEvents.js";
import { bindReadingEvents } from "./workspace/readingEvents.js";
import { bindAIReadingEvents } from "./workspace/workspaceEvents.js";

import { renderWorkspaceHeader } from "./workspace/workspaceHeader.js";
import { renderWorkspaceProgress } from "./workspace/workspaceProgress.js";
import { renderWorkspaceKPI } from "./workspace/workspaceKPI.js";
import { renderWorkspaceToolbar } from "./workspace/workspaceToolbar.js";

import {
    getReadingKey,
    renderWorkspaceGrid
} from "./workspace/workspaceGrid.js";

import "./meterWorkspace.css";


export function mountMeterModule(root) {

    let gridContainer = null;
    let activeReadingKey = null;


    // =====================================
    // Meter Navigation
    // =====================================

    function handleMeterNavigation(event) {

        const button = event.target.closest("[data-meter-nav]");

        if (!button || button.disabled) return;

        const readings =
            meterStore.getState().filteredReadings || [];

        if (readings.length < 2) return;

        const currentIndex = readings.findIndex(
            reading => getReadingKey(reading) === activeReadingKey
        );

        if (currentIndex < 0) return;

        const direction =
            button.dataset.meterNav === "next" ? 1 : -1;

        const nextIndex =
            (currentIndex + direction + readings.length) %
            readings.length;

        activeReadingKey =
            getReadingKey(readings[nextIndex]);

        renderGrid();
    }


    // =====================================
    // Navigate to Meter Reading History
    // =====================================

    function handleMeterHistory(event) {

        const button = event.target.closest(
            "[data-meter-history]"
        );

        if (!button) return;

        const meterId = button.dataset.meterId;

        if (
            !meterId ||
            !Number.isInteger(Number(meterId)) ||
            Number(meterId) <= 0
        ) {
            alert("ไม่พบรหัสมิเตอร์ที่ถูกต้อง");
            return;
        }

        navigate("meter-history", {
            meterId: Number(meterId)
        });
    }


    // =====================================
    // Customer Selection
    // =====================================

    function handleCustomerSelection(event) {

        const readingKey = event.detail?.readingKey;

        if (!readingKey) return;

        const reading =
            (meterStore.getState().readings || []).find(
                item => getReadingKey(item) === readingKey
            );

        if (!reading) return;

        activeReadingKey = readingKey;

        renderGrid();
    }


    // =====================================
    // Initialize
    // =====================================

    async function initialize() {

        try {

            await loadMeterReadings();

        } catch (err) {

            console.error(
                "Initialize Meter Workspace Error:",
                err
            );

        }

    }


    // =====================================
    // Render Workspace
    // =====================================

    function render() {

        const state = meterStore.getState();

        root.innerHTML = `
            <div class="meter-workspace">

                ${renderWorkspaceHeader(state)}

                ${renderWorkspaceProgress(state)}

                ${renderWorkspaceKPI(state)}

                ${renderWorkspaceToolbar(state)}

                <div id="meterGridContainer"></div>

            </div>
        `;

        gridContainer =
            root.querySelector("#meterGridContainer");

        renderGrid();

        bindEvents();

    }


    // =====================================
    // Render Meter Grid
    // =====================================

    function renderGrid() {

        if (!gridContainer) return;

        const state = meterStore.getState();

        const readings =
            state.filteredReadings || [];

        let currentIndex = readings.findIndex(
            reading => getReadingKey(reading) === activeReadingKey
        );

        if (currentIndex < 0) currentIndex = 0;

        activeReadingKey = readings.length
            ? getReadingKey(readings[currentIndex])
            : null;

        gridContainer.innerHTML =
            renderWorkspaceGrid(state, currentIndex);

        bindReadingEvents();

        bindAIReadingEvents();

    }


    // =====================================
    // Bind Events
    // =====================================

    function bindEvents() {

        bindSearchEvents();

        bindFilterEvents();


        // =====================================
        // Change Month
        // =====================================

        document
            .getElementById("monthFilter")
            ?.addEventListener("change", async event => {

                try {

                    const selectedMonth = event.target.value;

                    activeReadingKey = null;

                    await loadMeterReadings(selectedMonth);

                } catch (err) {

                    console.error(
                        "Change Month Error:",
                        err
                    );

                }

            });


        // =====================================
        // Generate New Month
        // =====================================

        document
            .getElementById("generateMonthBtn")
            ?.addEventListener("click", async () => {

                // อ่านเดือนจาก Dropdown โดยตรง
                const monthSelect =
                    document.getElementById("monthFilter");

                const fromMonth = monthSelect?.value;

                if (
                    !fromMonth ||
                    !/^\d{4}-(0[1-9]|1[0-2])$/.test(fromMonth)
                ) {

                    alert("กรุณาเลือกเดือนให้ถูกต้อง");

                    return;

                }


                // คำนวณเดือนถัดไป
                const [year, month] =
                    fromMonth.split("-").map(Number);

                const nextYear =
                    month === 12 ? year + 1 : year;

                const nextMonth =
                    month === 12 ? 1 : month + 1;

                const toMonth =
                    `${nextYear}-${String(nextMonth).padStart(2, "0")}`;


                // ยืนยันการสร้าง
                const confirmed = confirm(
                    `Create meter readings for ${toMonth} ?`
                );

                if (!confirmed) return;


                const button =
                    document.getElementById("generateMonthBtn");

                if (!button || button.disabled) return;

                const originalHTML = button.innerHTML;


                try {

                    button.disabled = true;

                    button.innerHTML = "⏳ กำลังสร้าง...";


                    // เรียก Backend
                    const result =
                        await generateNewMonth(fromMonth, toMonth);

                    console.log(
                        "Generate Month Result:",
                        result
                    );


                    // แจ้งผลการสร้าง
                    alert(
                        `${toMonth} created successfully.`
                    );


                    // โหลดข้อมูลเดือนใหม่
                    activeReadingKey = null;

                    await loadMeterReadings(toMonth);


                } catch (err) {

                    console.error(
                        "Generate Month Error:",
                        err
                    );

                    alert(
                        err?.message ||
                        "สร้างรายการมิเตอร์ไม่สำเร็จ"
                    );

                } finally {

                    button.disabled = false;

                    button.innerHTML = originalHTML;

                }

            });


        // =====================================
        // Generate Bills
        // =====================================

        document
            .getElementById("generateBillBtn")
            ?.addEventListener("click", async () => {

                const month =
                    document.getElementById("monthFilter")?.value ||
                    meterStore.getState().monthFilter;

                if (!month) {

                    alert("กรุณาเลือกเดือน");

                    return;

                }


                const confirmed = confirm(
                    `ต้องการสร้างใบแจ้งหนี้ของเดือน ${month} ใช่หรือไม่?`
                );

                if (!confirmed) return;


                const button =
                    document.getElementById("generateBillBtn");

                if (!button || button.disabled) return;

                const originalHTML = button.innerHTML;


                try {

                    button.disabled = true;

                    button.innerHTML = "⏳ กำลังสร้าง...";


                    await generateBilling(month);

                    await loadMeterReadings(month);


                    button.innerHTML = "✅ สำเร็จ";


                    setTimeout(() => {

                        navigate("billing", { month });

                    }, 800);


                } catch (err) {

                    console.error(
                        "Generate Bill Error:",
                        err
                    );

                    alert(
                        err?.message ??
                        "สร้างใบแจ้งหนี้ไม่สำเร็จ"
                    );


                } finally {

                    setTimeout(() => {

                        button.disabled = false;

                        button.innerHTML = originalHTML;

                    }, 1000);

                }

            });

    }


    // =====================================
    // Store Subscription
    // =====================================

    const unsubscribe = meterStore.subscribe(
        (state, previousState) => {

            if (
                state.readings !== previousState.readings ||
                state.loading !== previousState.loading
            ) {

                render();

                return;

            }


            if (
                state.filteredReadings !==
                previousState.filteredReadings
            ) {

                renderGrid();

            }

        }
    );


    // =====================================
    // Global Events
    // =====================================

    root.addEventListener(
        "click",
        handleMeterNavigation
    );

    root.addEventListener(
        "click",
        handleMeterHistory
    );

    document.addEventListener(
        "meter:select-customer",
        handleCustomerSelection
    );


    // =====================================
    // Start Module
    // =====================================

    render();

    initialize();


    // =====================================
    // Cleanup
    // =====================================

    return () => {

        unsubscribe();

        root.removeEventListener(
            "click",
            handleMeterNavigation
        );

        root.removeEventListener(
            "click",
            handleMeterHistory
        );

        document.removeEventListener(
            "meter:select-customer",
            handleCustomerSelection
        );

    };

}
