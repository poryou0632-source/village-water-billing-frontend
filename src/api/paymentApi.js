
 // src/api/paymentApi.js

import { http } from "./config.js";

const PAYMENT_RESOURCE = "/payments";

// บันทึกรายการชำระเงิน
export function receivePayment(data) {
    return http.post(PAYMENT_RESOURCE, data);
}

// ดึงรายการชำระเงินทั้งหมด
export function fetchPayments() {
    return http.get(PAYMENT_RESOURCE);
}

// ดึงรายการชำระเงินตาม BillID
export function fetchPaymentByBill(billId) {
    return http.get(`${PAYMENT_RESOURCE}/bill/${billId}`);
}
