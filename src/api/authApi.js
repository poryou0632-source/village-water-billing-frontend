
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
