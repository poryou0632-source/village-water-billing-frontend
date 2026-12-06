
/* src/api/authApi.js */

import { http } from "./config.js";

/**
 * เข้าสู่ระบบด้วย Username / Password
 * Backend: POST /api/auth/login
 */
export function loginUser(Username, Password) {
    return http.post("/auth/login", {
        Username,
        Password
    });
}

/**
 * เข้าสู่ระบบด้วย LINE Login
 * Backend: POST /api/auth/line-login
 */
export function lineLoginUser(lineIdToken) {
    return http.post("/auth/line-login", {
        lineIdToken
    });
}

/**
 * สมัครสมาชิกด้วย LINE Login
 * Backend: POST /api/auth/register
 */
export function registerUser(data) {
    return http.post("/auth/register", {
        CustomerCode: data.CustomerCode,
        HouseNo: data.HouseNo,
        Phone: data.Phone,
        Username: data.Username,
        Password: data.Password,
        lineIdToken: data.lineIdToken
    });
}

/**
 * ยืนยันการสมัครสมาชิกหลัง Admin อนุมัติ
 * Backend: POST /api/auth/registration-requests/:requestId/complete
 */
export function completeRegistration(requestId, lineIdToken) {
    return http.post(`/auth/registration-requests/${requestId}/complete`, {
        lineIdToken
    });
}

/**
 * ตรวจสอบสถานะ Session ปัจจุบัน
 * Backend: GET /api/auth/session
 */
export function getSession() {
    return http.get("/auth/session");
}

/**
 * ต่ออายุ Session อีก 15 นาที
 */
export function extendSession() {
    return http.post("/auth/session/extend", {});
}

/**
 * ออกจากระบบและยกเลิก Session
 */
export function logoutUser() {
    return http.post("/auth/logout", {});
}
/**
 * ตรวจสอบตัวตนผ่าน LINE เพื่อขอรีเซ็ตรหัสผ่าน
 * Backend: POST /api/auth/password-reset/verify-line
 */
export function verifyLinePasswordReset(Username, lineIdToken) {
    return http.post("/auth/password-reset/verify-line", {
        Username,
        lineIdToken
    });
}

/**
 * ยืนยันการตั้งรหัสผ่านใหม่
 * Backend: POST /api/auth/password-reset/confirm
 */
export function confirmPasswordReset(resetToken, newPassword) {
    return http.post("/auth/password-reset/confirm", {
        resetToken,
        newPassword
    });
}