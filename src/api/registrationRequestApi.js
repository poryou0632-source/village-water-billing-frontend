/**
 * src/api/registrationRequestApi.js
 * API สำหรับจัดการคำขอสมัครสมาชิก Resident
 */

import { http } from "./config.js";

const BASE_PATH = "/auth/admin/registration-requests";

/**
 * ดึงรายการคำขอสมัครสมาชิกที่รออนุมัติ
 * Backend ส่งกลับ { count, requests }
 */
export function fetchRegistrationRequests() {
    return http.get(BASE_PATH);
}

/**
 * ดึงรายละเอียดคำขอสมัครสมาชิกตาม RequestID
 * Backend ส่งกลับ { request }
 */
export function fetchRegistrationRequestById(requestId) {
    if (!requestId) {
        throw new Error("ไม่พบรหัสคำขอสมัครสมาชิก");
    }

    return http.get(`${BASE_PATH}/${requestId}`);
}

/**
 * อนุมัติหรือปฏิเสธคำขอสมัครสมาชิก
 *
 * decision: "Approved" หรือ "Rejected"
 * remark: หมายเหตุ (ไม่บังคับ)
 */
export function reviewRegistrationRequest(
    requestId,
    decision,
    remark = ""
) {
    if (!requestId) {
        throw new Error("ไม่พบรหัสคำขอสมัครสมาชิก");
    }

    if (!["Approved", "Rejected"].includes(decision)) {
        throw new Error("สถานะการพิจารณาไม่ถูกต้อง");
    }

    return http.patch(
        `${BASE_PATH}/${requestId}/review`,
        {
            decision,
            remark
        }
    );
}