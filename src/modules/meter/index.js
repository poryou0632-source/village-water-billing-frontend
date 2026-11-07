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
import { getReadingKey, renderWorkspaceGrid } from "./workspace/workspaceGrid.js";

import "./meterWorkspace.css";

export function mountMeterModule(root) {
    let gridContainer = null;
    let activeReadingKey = null;

    function handleMeterNavigation(event) {
        const button = event.target.closest("[data-meter-nav]");
        if (!button || button.disabled) return;

        const readings = meterStore.getState().filteredReadings || [];
        if (readings.length < 2) return;

        const currentIndex = readings.findIndex(
            reading => getReadingKey(reading) === activeReadingKey
        );
        if (currentIndex < 0) return;

        const direction = button.dataset.meterNav === "next" ? 1 : -1;
        const nextIndex = (currentIndex + direction + readings.length) % readings.length;
        activeReadingKey = getReadingKey(readings[nextIndex]);
        renderGrid();
    }

    function handleCustomerSelection(event) {
        const readingKey = event.detail?.readingKey;
        if (!readingKey) return;

        const reading = (meterStore.getState().readings || []).find(
            item => getReadingKey(item) === readingKey
        );
        if (!reading) return;

        activeReadingKey = readingKey;
        renderGrid();
    }

    async function initialize() {
        try {
            await loadMeterReadings();
        } catch (err) {
            console.error(err);
        }
    }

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

        gridContainer = document.getElementById("meterGridContainer");
        renderGrid();
        bindEvents();
    }

    function renderGrid() {
        if (!gridContainer) return;

        const state = meterStore.getState();
        const readings = state.filteredReadings || [];
        let currentIndex = readings.findIndex(
            reading => getReadingKey(reading) === activeReadingKey
        );

        if (currentIndex < 0) currentIndex = 0;
        activeReadingKey = readings.length
            ? getReadingKey(readings[currentIndex])
            : null;

        gridContainer.innerHTML = renderWorkspaceGrid(state, currentIndex);

        bindReadingEvents();
        bindAIReadingEvents();
    }

    function bindEvents() {
        bindSearchEvents();
        bindFilterEvents();

        document
            .getElementById("monthFilter")
            ?.addEventListener("change", async event => {
                try {
                    await loadMeterReadings(event.target.value);
                } catch (err) {
                    console.error(err);
                }
            });

        document
            .getElementById("generateMonthBtn")
            ?.addEventListener("click", async () => {
                const state = meterStore.getState();
                const fromMonth = state.monthFilter;
                if (!fromMonth) return;

                const nextDate = new Date(`${fromMonth}-01`);
                nextDate.setMonth(nextDate.getMonth() + 1);

                const toMonth =
                    `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;

                const confirmed = confirm(
                    `Create meter readings for ${toMonth} ?`
                );
                if (!confirmed) return;

                try {
                    await generateNewMonth(fromMonth, toMonth);
                    alert(`${toMonth} created successfully.`);
                    await loadMeterReadings(toMonth);
                } catch (err) {
                    alert(err.message);
                }
            });

        document
            .getElementById("generateBillBtn")
            ?.addEventListener("click", async () => {
                const month = meterStore.getState().monthFilter;

                if (!month) {
                    alert("กรุณาเลือกเดือน");
                    return;
                }

                const confirmed = confirm(
                    `ต้องการสร้างใบแจ้งหนี้ของเดือน ${month} ใช่หรือไม่?`
                );
                if (!confirmed) return;

                const button = document.getElementById("generateBillBtn");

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
                    console.error(err);
                    alert(err?.message ?? "สร้างใบแจ้งหนี้ไม่สำเร็จ");
                } finally {
                    setTimeout(() => {
                        button.disabled = false;
                        button.innerHTML = "🧾 Generate Bills";
                    }, 1000);
                }
            });
    }

    const unsubscribe = meterStore.subscribe((state, previousState) => {
        if (
            state.readings !== previousState.readings ||
            state.loading !== previousState.loading
        ) {
            render();
            return;
        }

        if (state.filteredReadings !== previousState.filteredReadings) {
            renderGrid();
        }
    });

    root.addEventListener("click", handleMeterNavigation);
    document.addEventListener("meter:select-customer", handleCustomerSelection);

    render();
    initialize();

    return () => {
        unsubscribe();
        root.removeEventListener("click", handleMeterNavigation);
        document.removeEventListener("meter:select-customer", handleCustomerSelection);
    };
}