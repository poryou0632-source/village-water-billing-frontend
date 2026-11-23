
import { http } from "./config.js";

export function fetchResidentDashboard() {
    return http.get("/resident/dashboard");
}

export function fetchResidentBills() {
    return http.get("/resident/bills");
}

export function fetchResidentBillDetail(billId) {
    return http.get(
        `/resident/bills/${encodeURIComponent(billId)}`
    );
}

export function fetchResidentPayments() {
    return http.get("/resident/payments");
}

// ========================================
// SUBMIT RESIDENT PAYMENT WITH SLIP IMAGE
// ========================================

export function submitResidentPayment(data) {
    const formData = new FormData();

    formData.append("BillID", String(data.BillID));
    formData.append("Amount", String(data.Amount));

    if (data.TransactionRef) {
        formData.append(
            "TransactionRef",
            String(data.TransactionRef)
        );
    }

    if (data.Remark) {
        formData.append(
            "Remark",
            String(data.Remark)
        );
    }

    if (data.SlipImage instanceof File) {
        formData.append(
            "SlipImage",
            data.SlipImage
        );
    }

    return http.upload(
        "/resident/payments",
        formData
    );
}
