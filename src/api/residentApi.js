
import { http } from "./config.js";


// ========================================
// RESIDENT DASHBOARD
// ========================================

export function fetchResidentDashboard() {
    return http.get("/resident/dashboard");
}


// ========================================
// RESIDENT BILLS
// ========================================

export function fetchResidentBills() {
    return http.get("/resident/bills");
}


// ========================================
// RESIDENT BILL DETAIL
// ========================================

export function fetchResidentBillDetail(billId) {
    return http.get(
        `/resident/bills/${encodeURIComponent(billId)}`
    );
}

// ========================================
// PUBLIC BILL DETAIL
//
// GET /api/billing/public/:token
// - เปิดดูรายละเอียดบิลผ่าน QR Code
// - ไม่ต้อง Login
// - ใช้ PublicToken สำหรับระบุบิล
// ========================================

export function fetchPublicBillDetail(token) {
    if (
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/i.test(token)
    ) {
        throw new Error("ลิงก์ใบแจ้งค่าน้ำไม่ถูกต้อง");
    }

    // ใช้ JWT จาก Session เดิม
    // Backend จะตรวจสอบว่าเป็นเจ้าของบิลหรือไม่
    return http.get(
        `/billing/public/${encodeURIComponent(token)}`
    );
}

// ========================================
// RESIDENT PROMPTPAY QR
//
// GET /api/resident/bills/:billId/qr
//
// - ใช้ยอดเงินจาก Backend
// - Backend ตรวจสอบสิทธิ์ลูกบ้าน
// - ส่ง QRDataURL กลับมาแสดงบนหน้าเว็บ
// ========================================

export function fetchResidentBillQR(billId) {
    if (
        billId === undefined ||
        billId === null ||
        String(billId).trim() === ""
    ) {
        throw new Error("ไม่พบรหัสบิลที่ต้องการสร้าง QR");
    }

    return http.get(
        `/resident/bills/${encodeURIComponent(billId)}/qr`
    );
}


// ========================================
// RESIDENT PAYMENT HISTORY
// ========================================

export function fetchResidentPayments() {
    return http.get("/resident/payments");
}


// ========================================
// SUBMIT RESIDENT PAYMENT WITH SLIP IMAGE
//
// POST /api/resident/payments
//
// ส่งข้อมูล:
// - BillID
// - Amount
// - TransactionRef (optional)
// - Remark (optional)
// - SlipImage
// ========================================

export function submitResidentPayment(data) {
    if (!data?.BillID) {
        throw new Error("ไม่พบรหัสบิล");
    }

    if (
        !Number.isFinite(Number(data.Amount)) ||
        Number(data.Amount) <= 0
    ) {
        throw new Error("จำนวนเงินไม่ถูกต้อง");
    }

    const formData = new FormData();

    formData.append(
        "BillID",
        String(data.BillID)
    );

    formData.append(
        "Amount",
        String(data.Amount)
    );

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
