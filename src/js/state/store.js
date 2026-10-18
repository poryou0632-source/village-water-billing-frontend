// src/js/state/store.js
// Framework-free observable store.

class Store {

    constructor(initialState = {}) {

        this.state = { ...initialState };

        this.listeners = new Set();

    }

    getState() {

        return this.state;

    }

    setState(patch) {

    const previousState = this.state;

    this.state = {

        ...this.state,

        ...(typeof patch === "function"

            ? patch(this.state)

            : patch)

    };

    this.listeners.forEach(

        listener =>

            listener(

                this.state,

                previousState

            )

    );

}

    subscribe(listener) {

        this.listeners.add(listener);

        return () =>

            this.listeners.delete(listener);

    }

}

// ======================================
// Global App Store
// ======================================

export const appStore = new Store({

    currentRoute: "dashboard",

    apiOnline: null

});

// ======================================
// Customer Store
// ======================================

export const customerStore = new Store({

    customers: [],

    filteredCustomers: [],

    searchTerm: "",

    statusFilter: "all",

    loading: false,

    error: null,

    lastFetchedAt: null

});

// ======================================
// Meter Workspace Store
// ======================================

export const meterStore = new Store({

    // Data
    readings: [],

    filteredReadings: [],

    months: [],

    // Search
    searchTerm: "",

    // Filters
    statusFilter: "all",

    monthFilter: "",

    pendingOnly: false,

    loading: false,

    error: null,

    lastFetchedAt: null

});

// ======================================

export function createStore(initialState) {

    return new Store(initialState);

}

// ======================================
// Billing Store
// ======================================

export const billingStore = new Store({

    // Data
    bills: [],

    filteredBills: [],

    months: [],

    // Search
    searchTerm: "",

    // Filters
    statusFilter: "all",

    monthFilter: "",

    loading: false,

    error: null,

    lastFetchedAt: null

});


 // ======================================
 // Collection Store
 // ======================================

export const collectionStore = createStore({

    payments: [],

    filteredPayments: [],

    bills: [],

    searchTerm: "",

    statusFilter: "all",

    loading: false,

    saving: false,

    error: null,

    lastFetchedAt: null

});
