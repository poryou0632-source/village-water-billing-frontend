// src/js/services/meterService.js
// Smart Village - Meter Service

import {
    fetchMeterWorkspace,
    fetchMeterReadingById,
    createMeterReading as apiCreateMeterReading,
    updateMeterReading as apiUpdateMeterReading,
    deleteMeterReading as apiDeleteMeterReading,
    generateMeterMonth as apiGenerateMeterMonth
} from "../../api/meterApi.js";

import {
    meterStore
} from "../state/store.js";


// =========================================================
// Constants
// =========================================================

const FIRST_LIVE_MONTH = "2026-10";

const SELECTED_MONTH_KEY =
    "smart-village-meter-selected-month";


// =========================================================
// Helpers
// =========================================================

function normalizeMeter(raw) {

    if (!raw) {
        return null;
    }


    return {

        ReadingID:
            raw.ReadingID ??
            null,

        MeterID:
            raw.MeterID ??
            null,

        CustomerID:
            raw.CustomerID ??
            null,

        CustomerCode:
            raw.CustomerCode ??
            "",

        CustomerName:
            raw.CustomerName ??
            "",

        HouseNo:
            raw.HouseNo ??
            "-",

        PreviousReading:
            raw.PreviousReading === null ||
            raw.PreviousReading === undefined
                ? null
                : Number(raw.PreviousReading),

        CurrentReading:
            raw.CurrentReading === null ||
            raw.CurrentReading === undefined
                ? null
                : Number(raw.CurrentReading),

        UsageUnit:
            raw.UsageUnit === null ||
            raw.UsageUnit === undefined
                ? null
                : Number(raw.UsageUnit),

        ReadingDate:
            raw.ReadingDate ??
            null,

        ReaderID:
            raw.ReaderID ??
            null,

        Status:
            raw.Status ??
            "Pending",

        VerifiedAt:
            raw.VerifiedAt ??
            null

    };

}


// =========================================================
// Month Helpers
// =========================================================

function normalizeMonths(
    months = [],
    selectedMonth = FIRST_LIVE_MONTH
) {

    const uniqueMonths =
        new Set(
            months.filter(Boolean)
        );


    // ต้องมีเดือนที่กำลังเปิดอยู่เสมอ
    uniqueMonths.add(
        selectedMonth
    );


    uniqueMonths.add(
        FIRST_LIVE_MONTH
    );


    return Array.from(
        uniqueMonths
    ).sort();

}


// =========================================================
// Selected Month Persistence
// =========================================================

export function getSavedMeterMonth() {

    try {

        const saved =
            localStorage.getItem(
                SELECTED_MONTH_KEY
            );


        if (
            saved &&
            /^\d{4}-\d{2}$/.test(saved)
        ) {

            return saved;

        }

    }

    catch (err) {

        console.warn(
            "Unable to read saved meter month:",
            err
        );

    }


    return FIRST_LIVE_MONTH;

}


export function saveMeterMonth(month) {

    if (
        !month ||
        !/^\d{4}-\d{2}$/.test(month)
    ) {

        return;

    }


    try {

        localStorage.setItem(
            SELECTED_MONTH_KEY,
            month
        );

    }

    catch (err) {

        console.warn(
            "Unable to save meter month:",
            err
        );

    }

}


// =========================================================
// Filter
// =========================================================

function applyFilters(
    readings,
    searchTerm,
    statusFilter,
    pendingOnly
) {

    const keyword =
        (searchTerm ?? "")
            .trim()
            .toLowerCase();


    return readings.filter(
        (reading) => {

            const customerCode =
                String(
                    reading.CustomerCode ?? ""
                ).toLowerCase();

            const customerName =
                String(
                    reading.CustomerName ?? ""
                ).toLowerCase();

            const houseNo =
                String(
                    reading.HouseNo ?? ""
                ).toLowerCase();


            const matchSearch =
                !keyword ||
                customerCode.includes(keyword) ||
                customerName.includes(keyword) ||
                houseNo.includes(keyword);


            const matchStatus =
                statusFilter === "all" ||
                reading.Status === statusFilter;


            const matchPending =
                !pendingOnly ||
                reading.Status === "Pending";


            return (
                matchSearch &&
                matchStatus &&
                matchPending
            );

        }
    );

}


// =========================================================
// Recompute Filtered
// =========================================================

function recomputeFiltered() {

    const state =
        meterStore.getState();


    meterStore.setState({

        filteredReadings:
            applyFilters(
                state.readings,
                state.searchTerm,
                state.statusFilter,
                state.pendingOnly
            )

    });

}


// =========================================================
// Load Meter Workspace
// =========================================================

export async function loadMeterReadings(
    month = null
) {

    meterStore.setState({

        loading: true,

        error: null

    });


    try {

        // ---------------------------------------------
        // ใช้เดือนที่ส่งมา
        // ถ้าไม่มี ใช้เดือนที่จำไว้
        // ---------------------------------------------

        const requestedMonth =
            month ||
            getSavedMeterMonth() ||
            FIRST_LIVE_MONTH;


        // ---------------------------------------------
        // Save เดือนล่าสุด
        // ---------------------------------------------

        saveMeterMonth(
            requestedMonth
        );


        // ---------------------------------------------
        // เรียก Backend
        // ---------------------------------------------

        const response =
            await fetchMeterWorkspace(
                requestedMonth
            );


        // ---------------------------------------------
        // Normalize Readings
        // ---------------------------------------------

        const readings =
            (response?.data ?? [])
                .map(normalizeMeter)
                .filter(Boolean);


        // ---------------------------------------------
        // Normalize Months
        // ---------------------------------------------

        const months =
            normalizeMonths(
                response?.months ?? [],
                requestedMonth
            );


        // ---------------------------------------------
        // IMPORTANT
        // ใช้ requestedMonth เป็นเดือนปัจจุบัน
        // ไม่ปล่อยให้ Backend เปลี่ยนกลับ
        // ---------------------------------------------

        const currentMonth =
            requestedMonth;


        // ---------------------------------------------
        // Update Store
        // ---------------------------------------------

        meterStore.setState({

            readings,

            months,

            monthFilter:
                currentMonth,

            loading: false,

            lastFetchedAt:
                new Date().toISOString(),

            error: null

        });


        // ---------------------------------------------
        // Apply Filter
        // ---------------------------------------------

        recomputeFiltered();


        return readings;

    }

    catch (err) {

        meterStore.setState({

            loading: false,

            error:
                err?.message ||
                "ไม่สามารถโหลดข้อมูลมิเตอร์ได้"

        });


        throw err;

    }

}


// =========================================================
// Get Single Reading
// =========================================================

export async function getMeterReading(
    id
) {

    const response =
        await fetchMeterReadingById(
            id
        );


    return normalizeMeter(
        response?.data ||
        response
    );

}


// =========================================================
// Add Meter Reading
// =========================================================

export async function addMeterReading(
    payload
) {

    const response =
        await apiCreateMeterReading(
            payload
        );


    const state =
        meterStore.getState();


    await loadMeterReadings(
        state.monthFilter
    );


    return normalizeMeter(
        response?.data ||
        response
    );

}


// =========================================================
// Edit Meter Reading
// =========================================================


export async function editMeterReading(id, payload) {

    console.log("EDIT METER READING");
    console.log("ReadingID:", id);
    console.log("Payload:", payload);

    if (
        id === null ||
        id === undefined ||
        String(id).trim() === "" ||
        !Number.isFinite(Number(id))
    ) {
        throw new Error(
            `Invalid ReadingID: ${id}`
        );
    }

    const response = await apiUpdateMeterReading(
        id,
        payload
    );

    const updated = normalizeMeter(
        response?.data || response
    );

    const state = meterStore.getState();

    const readings = state.readings.map(
        (reading) =>
            String(reading.ReadingID) === String(updated.ReadingID)
                ? updated
                : reading
    );

    meterStore.setState({ readings });

    recomputeFiltered();

    return updated;
}



// =========================================================
// Delete Meter Reading
// =========================================================

export async function removeMeterReading(
    id
) {

    await apiDeleteMeterReading(
        id
    );


    const state =
        meterStore.getState();


    await loadMeterReadings(
        state.monthFilter
    );

}


// =========================================================
// Search
// =========================================================

export function setSearchTerm(
    term
) {

    const state =
        meterStore.getState();


    meterStore.setState({

        searchTerm:
            term,

        filteredReadings:
            applyFilters(
                state.readings,
                term,
                state.statusFilter,
                state.pendingOnly
            )

    });

}


// =========================================================
// Status Filter
// =========================================================

export function setStatusFilter(
    status
) {

    const state =
        meterStore.getState();


    meterStore.setState({

        statusFilter:
            status,

        filteredReadings:
            applyFilters(
                state.readings,
                state.searchTerm,
                status,
                state.pendingOnly
            )

    });

}


// =========================================================
// Pending Only
// =========================================================

export function setPendingOnly(
    value
) {

    const state =
        meterStore.getState();


    meterStore.setState({

        pendingOnly:
            value,

        filteredReadings:
            applyFilters(
                state.readings,
                state.searchTerm,
                state.statusFilter,
                value
            )

    });

}


// =========================================================
// Generate New Month
// =========================================================

export async function generateNewMonth(
    fromMonth,
    toMonth
) {

    const response =
        await apiGenerateMeterMonth({

            fromMonth,

            toMonth

        });


    saveMeterMonth(
        toMonth
    );


    await loadMeterReadings(
        toMonth
    );


    return response;

}