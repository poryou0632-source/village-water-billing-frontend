/* src/api/verificationApi.js */

import { http, API_BASE_URL } from "./config.js";

// โหลดรายการ OCR ที่รอเจ้าหน้าที่ตรวจสอบ
export function fetchPendingVerifications() {
    return http.get("/verifications/pending");
}

// ยืนยันค่ามิเตอร์ที่เจ้าหน้าที่ตรวจสอบจากภาพแล้ว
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

// โหลดภาพมิเตอร์จาก Backend ที่ตรวจสอบสิทธิ์แล้ว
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
