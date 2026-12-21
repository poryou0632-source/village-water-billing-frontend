
/**
 * src/api/config.js
 * HTTP client กลางของระบบจัดการค่าน้ำหมู่บ้านโสกเดื่อ
 * ใช้ fetch() เฉพาะไฟล์นี้
 */

// ป้องกันเครื่องหมาย / ซ้ำระหว่าง Base URL และ Endpoint
export const API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL || "/api"
).replace(/\/+$/, "");

const TOKEN_KEY = "smart-village-auth-token";

// ป้องกันการแจ้ง Session Expired ซ้ำ
let sessionExpiredNotified = false;

// Error Codes ที่เกี่ยวข้องกับ Authentication / Session
const SESSION_ERROR_CODES = [
    "SESSION_EXPIRED",
    "SESSION_INVALID",
    "TOKEN_INVALID",
    "TOKEN_MISSING",
    "AUTH_REQUIRED",
    "ACCOUNT_INACTIVE",
    "USER_NOT_FOUND"
];

/**
 * Custom API Error
 */
export class ApiError extends Error {
    constructor(message, status, details) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.details = details;
    }
}

/**
 * อ่าน Token จาก Local Storage
 */
function getAuthToken() {
    try {
        return localStorage.getItem(TOKEN_KEY);
    } catch {
        return null;
    }
}

/**
 * แจ้งให้ Frontend ทราบเมื่อ Session หมดอายุ
 */
function notifySessionExpired(payload) {
    if (typeof window === "undefined") return;
    if (sessionExpiredNotified) return;

    sessionExpiredNotified = true;

    window.dispatchEvent(
        new CustomEvent("auth:session-expired", {
            detail: payload
        })
    );
}

/**
 * เรียกเมื่อ Login สำเร็จ
 */
export function resetSessionExpiredNotification() {
    sessionExpiredNotified = false;
}

/**
 * ตรวจสอบว่า Response เป็น JSON หรือไม่
 */
function isJsonContentType(contentType = "") {
    return (
        contentType.includes("application/json") ||
        contentType.includes("+json")
    );
}

/**
 * แปลง Error Response
 */
async function parseErrorResponse(response) {
    const contentType =
        response.headers.get("content-type") || "";

    if (isJsonContentType(contentType)) {
        return await response.json().catch(() => null);
    }

    return await response.text().catch(() => "");
}

/**
 * ส่งคำขอไปยัง Backend
 */
async function request(path, options = {}) {
    const normalizedPath = String(path).startsWith("/")
        ? String(path)
        : `/${path}`;

    const url = `${API_BASE_URL}${normalizedPath}`;

    const shouldAttachAuth = options.auth !== false;

    const token = shouldAttachAuth
        ? getAuthToken()
        : null;

    const headers = {
        Accept: options.responseType === "blob"
            ? "image/*, application/json"
            : "application/json",

        ...(token
            ? { Authorization: `Bearer ${token}` }
            : {}),

        ...(options.headers || {})
    };

    const config = {
        method: options.method || "GET",
        headers
    };

    // ส่งข้อมูล JSON
    if (options.body !== undefined) {
        config.headers["Content-Type"] = "application/json";
        config.body = JSON.stringify(options.body);
    }

    // ส่งไฟล์
    if (options.formData !== undefined) {
        delete config.headers["Content-Type"];
        config.body = options.formData;
    }

    let response;

    try {
        response = await fetch(url, config);
    } catch (networkError) {
        throw new ApiError(
            "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่อหรือ URL ของ API",
            0,
            networkError
        );
    }

    // จัดการ Error ก่อนแปลง Response
    if (!response.ok) {
        const payload = await parseErrorResponse(response);

        const message =
            payload &&
            typeof payload === "object" &&
            (payload.message || payload.error)
                ? payload.message || payload.error
                : `คำขอไม่สำเร็จ (HTTP ${response.status})`;

        const errorCode =
            payload && typeof payload === "object"
                ? payload.code
                : null;

        // แจ้ง Session Expired เฉพาะ Error ที่เกี่ยวข้องจริง
        if (
            response.status === 401 &&
            shouldAttachAuth &&
            token &&
            SESSION_ERROR_CODES.includes(errorCode)
        ) {
            notifySessionExpired(payload);
        }

        throw new ApiError(
            message,
            response.status,
            payload
        );
    }

    // รับข้อมูลภาพ
    if (options.responseType === "blob") {
        return response.blob();
    }

    // รับ JSON หรือ Text
    const contentType =
        response.headers.get("content-type") || "";

    return isJsonContentType(contentType)
        ? await response.json().catch(() => null)
        : await response.text();
}

/**
 * ฟังก์ชันกลางสำหรับเรียก API
 */
export const http = {
    get(path, options = {}) {
        return request(path, {
            ...options,
            method: "GET"
        });
    },

    post(path, body, options = {}) {
        return request(path, {
            ...options,
            method: "POST",
            body
        });
    },

    put(path, body, options = {}) {
        return request(path, {
            ...options,
            method: "PUT",
            body
        });
    },

    patch(path, body, options = {}) {
        return request(path, {
            ...options,
            method: "PATCH",
            body
        });
    },

    delete(path, options = {}) {
        return request(path, {
            ...options,
            method: "DELETE"
        });
    },

    upload(path, formData, options = {}) {
        return request(path, {
            ...options,
            method: "POST",
            formData
        });
    }
};
