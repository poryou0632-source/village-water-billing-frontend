
import { http } from "./config.js";

const PAYMENT_RESOURCE = "/payments";

// =====================================
// Create Payment
// บันทึกรายการชำระเงิน
// =====================================

export function receivePayment(data) {
    return http.post(PAYMENT_RESOURCE, data);
}


// =====================================
// Get All Payments
// ดึงรายการชำระเงินทั้งหมด
// =====================================

export function fetchPayments() {
    return http.get(PAYMENT_RESOURCE);
}


// =====================================
// Get Payment By BillID
// ดึงรายการชำระเงินตาม BillID
// =====================================

export function fetchPaymentByBill(billId) {
    return http.get(`${PAYMENT_RESOURCE}/bill/${billId}`);
}


// =====================================
// Approve Payment
// Admin อนุมัติการชำระเงิน
// =====================================

export function approvePayment(paymentId) {
    return http.patch(
        `${PAYMENT_RESOURCE}/${paymentId}/verify`,
        {}
    );
}


// =====================================
// Reject Payment
// Admin ปฏิเสธการชำระเงิน
// =====================================

export function rejectPayment(paymentId, remark) {
    return http.patch(
        `${PAYMENT_RESOURCE}/${paymentId}/reject`,
        {
            Remark: remark
        }
    );
}
// =====================================
// Get Payment Slip
// ดึงภาพสลิปจาก Backend
// =====================================

export function fetchPaymentSlip(paymentId) {
    return http.get(
        `${PAYMENT_RESOURCE}/${paymentId}/slip`,
        {
            responseType: "blob"
        }
    );
}