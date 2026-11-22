// src/api/residentApi.js

import { http } from "./config.js";

export function fetchResidentDashboard() {
    return http.get("/resident/dashboard");
}

export function fetchResidentBills() {
    return http.get("/resident/bills");
}

export function fetchResidentBillDetail(billId) {
    return http.get(`/resident/bills/${encodeURIComponent(billId)}`);
}

export function fetchResidentPayments() {
    return http.get("/resident/payments");
}

export function submitResidentPayment(data) {
    return http.post("/resident/payments", data);
}