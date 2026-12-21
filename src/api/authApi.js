
/* src/api/authApi.js */

import {
    http,
    resetSessionExpiredNotification
} from "./config.js";

/**
 * เข้าสู่ระบบด้วย Username / Password
 * Backend: POST /api/auth/login
 */
export async function loginUser(Username, Password) {
    const result = await http.post("/auth/login", {
        Username,
        Password
    });

    resetSessionExpiredNotification();

    return result;
}

/**
 * เข้าสู่ระบบด้วย LINE Login
 * Backend: POST /api/auth/line-login
 */
export async function lineLoginUser(lineIdToken) {
    const result = await http.post("/auth/line-login", {
        lineIdToken
    });

    resetSessionExpiredNotification();

    return result;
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
 * ตรวจสอบ Session ปัจจุบัน
 * Backend: GET /api/auth/session
 */
export async function getSession() {
    return http.get("/auth/session");
}

/**
 * ต่ออายุ Session อีก 30 นาที
 * Backend: POST /api/auth/session/extend
 */
export async function extendSession() {
    return http.post("/auth/session/extend", {});
}

/**
 * ออกจากระบบและยกเลิก Session
 * Backend: POST /api/auth/logout
 */
export async function logoutUser() {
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
