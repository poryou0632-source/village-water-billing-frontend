
/* src/api/authApi.js */

import { http } from "./config.js";

/**
 * เข้าสู่ระบบ
 * Backend: POST /api/auth/login
 */
export function loginUser(Username, Password) {
    return http.post("/auth/login", {
        Username,
        Password
    });
}
