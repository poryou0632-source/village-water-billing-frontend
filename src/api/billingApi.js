// src/api/billingApi.js

import { http } from "./config.js";

const BILLING_RESOURCE = "/billing";

// =====================================
// Billing Workspace
// =====================================

export function fetchBillingWorkspace(month = null) {

    if (month) {

        return http.get(

            `${BILLING_RESOURCE}?month=${month}`

        );

    }

    return http.get(

        BILLING_RESOURCE

    );

}

// =====================================
// Generate Bills
// =====================================

export function generateBills(month) {

    return http.post(

        `${BILLING_RESOURCE}/generate`,

        {

            month

        }

    );

}