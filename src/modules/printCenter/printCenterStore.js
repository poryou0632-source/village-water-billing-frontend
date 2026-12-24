
import { createStore } from "../../js/state/store.js";

export const printCenterStore = createStore({
    bills: [],
    filteredBills: [],
    months: [],

    searchTerm: "",
    statusFilter: "all",
    monthFilter: "",

    selectedBillIds: [],

    printing: false,
    printProgress: {
        current: 0,
        total: 0
    },

    printResults: {},

    loading: false,
    error: null,
    lastFetchedAt: null
});
