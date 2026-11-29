
/**
 * src/api/config.js
 * HTTP client กลางของระบบจัดการค่าน้ำหมู่บ้านโสกเดื่อ
 * ใช้ fetch() เฉพาะไฟล์นี้
 */

export const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "/api";

const TOKEN_KEY = "smart-village-auth-token";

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

    window.dispatchEvent(
        new CustomEvent("auth:session-expired", {
            detail: payload
        })
    );
}

/**
 * ส่งคำขอไปยัง Backend
 */
async function request(path, options = {}) {
    const url = `${API_BASE_URL}${path}`;

    const token = getAuthToken();

    const headers = {
        Accept: "application/json",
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

    // ส่งไฟล์ เช่น รูปมิเตอร์
    // ไม่กำหนด Content-Type เอง เพื่อให้ Browser ตั้ง boundary
    if (options.formData !== undefined) {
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

    const contentType =
        response.headers.get("content-type") || "";

    const isJson =
        contentType.includes("application/json");

    const payload = isJson
        ? await response.json().catch(() => null)
        : await response.text();

    if (!response.ok) {
        const message =
            payload &&
            typeof payload === "object" &&
            (payload.message || payload.error)
                ? payload.message || payload.error
                : `คำขอไม่สำเร็จ (HTTP ${response.status})`;

        // ตรวจจับเฉพาะ Session ที่หมดอายุหรือถูกยกเลิก
        if (
            response.status === 401 &&
            payload &&
            typeof payload === "object" &&
            payload.code === "SESSION_EXPIRED"
        ) {
            notifySessionExpired(payload);
        }

        throw new ApiError(
            message,
            response.status,
            payload
        );
    }

    return payload;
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
