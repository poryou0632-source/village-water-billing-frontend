
import { createStore } from "../../js/state/store.js";

export const printCenterStore = createStore({
    // =====================================
    // Billing Data
    // =====================================

    bills: [],
    filteredBills: [],
    months: [],

    // =====================================
    // Filters
    // =====================================

    searchTerm: "",
    statusFilter: "all",
    monthFilter: "",

    // =====================================
    // Selected Bills
    // =====================================

    selectedBillIds: [],

    // =====================================
    // Printing State
    // =====================================

    printing: false,

    printProgress: {
        current: 0,
        total: 0
    },

    // สถานะผลการพิมพ์รายบิล
    // pending | printing | success | failed
    printResults: {},

    // =====================================
    // Loading / Error
    // =====================================

    loading: false,
    error: null,
    lastFetchedAt: null
});
