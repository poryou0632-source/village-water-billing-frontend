
/* src/api/verificationApi.js */

import { http, API_BASE_URL } from "./config.js";


// =============================================
// 1. ระบบตรวจสอบ OCR เดิม
// =============================================

// โหลดรายการ OCR ที่รอเจ้าหน้าที่ตรวจสอบ
export function fetchPendingVerifications() {
    return http.get("/verifications/pending");
}


// ยืนยันค่ามิเตอร์ที่เจ้าหน้าที่ตรวจสอบจากภาพแล้ว
// ใช้สำหรับกระบวนการตรวจสอบเดิม
export function verifyMeterReading(
    attemptId,
    verifiedValue,
    verificationNote = ""
) {
    return http.post(
        `/verifications/${encodeURIComponent(attemptId)}/verify`,
        {
            verifiedValue: Number(verifiedValue),
            verificationNote: String(
                verificationNote || ""
            ).trim()
        }
    );
}


// โหลดผลประเมินประสิทธิภาพ OCR
export function fetchOcrEvaluation() {
    return http.get("/verifications/evaluation");
}


// =============================================
// 2. ระบบ Ground Truth สำหรับ Admin
// =============================================

// โหลดรายการภาพมิเตอร์ทั้งหมดที่ใช้บันทึก Ground Truth
// GET /api/verifications/ground-truth
export function fetchGroundTruthImages() {
    return http.get("/verifications/ground-truth");
}


// บันทึกค่ามิเตอร์จริงที่ Admin อ่านจากภาพ
// POST /api/verifications/:attemptId/ground-truth
//
// groundTruthValue = ค่ามิเตอร์จริง
// groundTruthNote = หมายเหตุเพิ่มเติม
//
// ไม่ใช่การยืนยันค่ามิเตอร์ในระบบออกบิล
export function saveGroundTruth(
    attemptId,
    groundTruthValue,
    groundTruthNote = ""
) {
    const value = Number(groundTruthValue);

    if (
        !Number.isSafeInteger(Number(attemptId)) ||
        Number(attemptId) <= 0
    ) {
        throw new Error("AttemptID ไม่ถูกต้อง");
    }

    if (
        groundTruthValue === undefined ||
        groundTruthValue === null ||
        String(groundTruthValue).trim() === "" ||
        !Number.isFinite(value) ||
        value < 0
    ) {
        throw new Error(
            "กรุณากรอกค่ามิเตอร์จริงเป็นตัวเลขตั้งแต่ 0 ขึ้นไป"
        );
    }

    return http.post(
        `/verifications/${encodeURIComponent(attemptId)}/ground-truth`,
        {
            groundTruthValue: value,
            groundTruthNote: String(
                groundTruthNote || ""
            ).trim()
        }
    );
}


// =============================================
// 3. โหลดภาพมิเตอร์จาก Backend
// =============================================

// โหลดภาพมิเตอร์จาก Backend ที่ตรวจสอบสิทธิ์แล้ว
// ใช้ได้ทั้งหน้าตรวจสอบ OCR และหน้า Ground Truth
export async function fetchVerificationImage(attemptId) {
    const token = localStorage.getItem(
        "smart-village-auth-token"
    );

    if (!token) {
        throw new Error(
            "กรุณาเข้าสู่ระบบก่อนดูภาพมิเตอร์"
        );
    }

    const response = await fetch(
        `${API_BASE_URL}/verifications/${encodeURIComponent(attemptId)}/image`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    if (!response.ok) {
        throw new Error(
            response.status === 401
                ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่"
                : response.status === 403
                    ? "คุณไม่มีสิทธิ์ดูภาพมิเตอร์"
                    : response.status === 404
                        ? "ไม่พบภาพมิเตอร์ของรายการนี้"
                        : "ไม่สามารถโหลดภาพมิเตอร์ได้"
        );
    }

    const blob = await response.blob();

    if (!blob.type.startsWith("image/")) {
        throw new Error(
            "ข้อมูลที่ได้รับไม่ใช่ไฟล์ภาพ"
        );
    }

    return URL.createObjectURL(blob);
}
