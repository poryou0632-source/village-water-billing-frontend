
/**
 * src/auth/sessionManager.js
 * จัดการ Session Timeout ของระบบหมู่บ้านโสกเดื่อ
 *
 * Idle Timeout: 15 นาที
 * Warning: 1 นาทีก่อนหมดเวลา
 * Backend Extension: เมื่อ Session เหลือไม่เกิน 5 นาที
 */

import {
    getSession,
    extendSession,
    logoutUser
} from "../api/authApi.js";

const IDLE_TIMEOUT = 15 * 60 * 1000;
const WARNING_TIME = 60 * 1000;
const EXTEND_THRESHOLD = 5 * 60 * 1000;

const ACTIVITY_EVENTS = [
    "click",
    "keydown",
    "mousedown",
    "touchstart",
    "scroll"
];

const CHANNEL_NAME = "smart-village-session";
const LOGOUT_STORAGE_KEY = "smart-village-session-logout";
const TOKEN_KEY = "smart-village-auth-token";

let idleTimer = null;
let warningTimer = null;
let backendTimer = null;
let activityThrottleTimer = null;

let lastActivity = Date.now();
let backendExpiresAt = 0;

let running = false;
let warningVisible = false;
let extending = false;
let loggingOut = false;

let onWarning = null;
let onContinue = null;
let onLogout = null;

let channel = null;
let storageListenerAttached = false;

/**
 * ตรวจสอบว่าเป็น Session ที่หมดอายุหรือถูกยกเลิกหรือไม่
 */
function isSessionExpiredError(error) {
    return (
        error?.status === 401 ||
        error?.details?.code === "SESSION_EXPIRED"
    );
}

/**
 * เริ่มต้นระบบ Session Manager
 */
export async function startSessionManager(callbacks = {}) {
    if (running) {
        return true;
    }

    onWarning = callbacks.onWarning || null;
    onContinue = callbacks.onContinue || null;
    onLogout = callbacks.onLogout || null;

    loggingOut = false;

    try {
        // ตรวจสอบ Session กับ Backend
        const result = await getSession();

        if (!result?.active) {
            await forceLogout("Session หมดอายุแล้ว");
            return false;
        }

        const remainingSeconds = Number(
            result?.session?.RemainingSeconds
        );

        if (
            !Number.isFinite(remainingSeconds) ||
            remainingSeconds <= 0
        ) {
            await forceLogout("Session หมดอายุแล้ว");
            return false;
        }

        // ใช้เวลาคงเหลือจริงจาก Backend
        backendExpiresAt =
            Date.now() + remainingSeconds * 1000;

    } catch (error) {

        if (isSessionExpiredError(error)) {
            await forceLogout(
                "Session หมดอายุหรือถูกยกเลิกแล้ว"
            );

            return false;
        }

        // กรณีเครือข่ายมีปัญหา ไม่ล้าง Token ทันที
        throw error;
    }

    running = true;
    loggingOut = false;
    warningVisible = false;
    lastActivity = Date.now();

    setupBroadcastChannel();
    attachActivityListeners();

    scheduleTimers();
    scheduleBackendCheck();

    return true;
}

/**
 * เพิ่ม Event Listener สำหรับกิจกรรมผู้ใช้
 */
function attachActivityListeners() {
    ACTIVITY_EVENTS.forEach(eventName => {
        window.addEventListener(
            eventName,
            handleUserActivity,
            { passive: true }
        );
    });
}

/**
 * ลบ Event Listener
 */
function detachActivityListeners() {
    ACTIVITY_EVENTS.forEach(eventName => {
        window.removeEventListener(
            eventName,
            handleUserActivity
        );
    });

    window.removeEventListener(
        "storage",
        handleStorageEvent
    );

    storageListenerAttached = false;
}

/**
 * ตรวจจับกิจกรรมผู้ใช้
 */
function handleUserActivity() {
    if (!running || loggingOut) return;

    lastActivity = Date.now();

    // แจ้งแท็บอื่นว่ามีการใช้งาน
    broadcastActivity();

    // หากกำลังแสดงคำเตือน ให้ซ่อน
    if (warningVisible) {
        warningVisible = false;
        onWarning?.(false);
    }

    scheduleTimers();

    // ตรวจสอบเวลาหมดอายุของ Backend
    // ต่ออายุเมื่อมีการใช้งานจริงเท่านั้น
    if (
        backendExpiresAt - Date.now() <=
        EXTEND_THRESHOLD
    ) {
        extendBackendSession();
    }
}

/**
 * ตั้งเวลาเตือนและ Logout
 */
function scheduleTimers() {
    clearTimeout(idleTimer);
    clearTimeout(warningTimer);

    if (!running || loggingOut) return;

    const now = Date.now();

    // เวลาหมดอายุจากกิจกรรมผู้ใช้
    const idleDeadline =
        lastActivity + IDLE_TIMEOUT;

    // เวลาหมดอายุจริงจาก Backend
    const actualDeadline = Math.min(
        idleDeadline,
        backendExpiresAt
    );

    const remaining = actualDeadline - now;

    if (remaining <= 0) {
        forceLogout("Session หมดอายุแล้ว");
        return;
    }

    const warningDelay = Math.max(
        0,
        remaining - WARNING_TIME
    );

    warningTimer = setTimeout(() => {
        showWarning();
    }, warningDelay);

    idleTimer = setTimeout(() => {
        forceLogout("ไม่มีการใช้งานเกินเวลาที่กำหนด");
    }, remaining);
}

/**
 * แสดงคำเตือนก่อนหมดเวลา
 */
function showWarning() {
    if (!running || loggingOut) return;

    const idleDeadline =
        lastActivity + IDLE_TIMEOUT;

    const actualDeadline = Math.min(
        idleDeadline,
        backendExpiresAt
    );

    const remaining = actualDeadline - Date.now();

    // หากยังเหลือเวลามากกว่า 1 นาที
    // ให้ตั้งเวลาใหม่ตามเวลาจริง
    if (remaining > WARNING_TIME) {
        scheduleTimers();
        return;
    }

    if (remaining <= 0) {
        forceLogout("Session หมดอายุแล้ว");
        return;
    }

    warningVisible = true;
    onWarning?.(true);
}

/**
 * ตั้งเวลาตรวจสอบ Session ฝั่ง Backend
 */
function scheduleBackendCheck() {
    clearTimeout(backendTimer);

    if (!running || loggingOut) return;

    const remaining =
        backendExpiresAt - Date.now();

    if (remaining <= 0) {
        forceLogout("Session หมดอายุแล้ว");
        return;
    }

    // ตรวจสอบเมื่อ Session เหลือไม่เกิน 5 นาที
    const delay = Math.max(
        1000,
        remaining - EXTEND_THRESHOLD
    );

    backendTimer = setTimeout(() => {
        if (!running || loggingOut) return;

        const idleTime =
            Date.now() - lastActivity;

        // ต่ออายุเฉพาะเมื่อมีการใช้งานจริง
        if (idleTime < IDLE_TIMEOUT) {
            extendBackendSession();
        } else {
            scheduleTimers();
        }
    }, delay);
}

/**
 * ต่ออายุ Session บน Backend
 */
async function extendBackendSession() {
    if (
        !running ||
        loggingOut ||
        extending
    ) {
        return false;
    }

    // ไม่ต่ออายุหากไม่มีการใช้งาน
    if (
        Date.now() - lastActivity >= IDLE_TIMEOUT
    ) {
        return false;
    }

    extending = true;

    try {
        const result = await extendSession();

        if (!result?.active) {
            await forceLogout("ไม่สามารถต่ออายุ Session ได้");
            return false;
        }

        const remainingSeconds = Number(
            result?.session?.RemainingSeconds
        );

        if (
            !Number.isFinite(remainingSeconds) ||
            remainingSeconds <= 0
        ) {
            await forceLogout("Session หมดอายุแล้ว");
            return false;
        }

        backendExpiresAt =
            Date.now() + remainingSeconds * 1000;

        scheduleTimers();
        scheduleBackendCheck();

        return true;

    } catch (error) {

        if (isSessionExpiredError(error)) {
            await forceLogout(
                "Session หมดอายุหรือถูกยกเลิกแล้ว"
            );
        } else {
            console.error(
                "ไม่สามารถต่ออายุ Session ได้:",
                error
            );
        }

        return false;

    } finally {
        extending = false;
    }
}

/**
 * ผู้ใช้กดปุ่มใช้งานต่อ
 */
export async function continueSession() {
    if (
        !running ||
        loggingOut ||
        extending
    ) {
        return false;
    }

    extending = true;

    try {
        const result = await extendSession();

        if (!result?.active) {
            await forceLogout("ไม่สามารถต่ออายุ Session ได้");
            return false;
        }

        const remainingSeconds = Number(
            result?.session?.RemainingSeconds
        );

        if (
            !Number.isFinite(remainingSeconds) ||
            remainingSeconds <= 0
        ) {
            await forceLogout("Session หมดอายุแล้ว");
            return false;
        }

        backendExpiresAt =
            Date.now() + remainingSeconds * 1000;

        lastActivity = Date.now();

        warningVisible = false;
        onWarning?.(false);

        scheduleTimers();
        scheduleBackendCheck();

        broadcastActivity();

        onContinue?.();

        return true;

    } catch (error) {

        console.error(
            "ต่ออายุ Session ไม่สำเร็จ:",
            error
        );

        if (isSessionExpiredError(error)) {
            await forceLogout(
                "Session หมดอายุหรือถูกยกเลิกแล้ว"
            );
        }

        return false;

    } finally {
        extending = false;
    }
}

/**
 * จัดการ Logout
 */
export async function forceLogout(
    reason = "ออกจากระบบ"
) {
    if (loggingOut) return;

    loggingOut = true;
    running = false;

    // แจ้งแท็บอื่นก่อนปิด Channel
    if (channel) {
        channel.postMessage({
            type: "SESSION_LOGOUT",
            reason
        });
    }

    // Fallback สำหรับ Browser ที่ไม่รองรับ BroadcastChannel
    try {
        localStorage.setItem(
            LOGOUT_STORAGE_KEY,
            JSON.stringify({
                time: Date.now(),
                reason
            })
        );
    } catch {
        // ไม่ให้การแจ้งเตือนข้ามแท็บขัดขวาง Logout
    }

    stopSessionManager();

    // ยกเลิก Session ฝั่ง Backend
    // หากหมดอายุแล้วก็ยังต้อง Logout ในเครื่องต่อ
    try {
        await logoutUser();
    } catch (error) {
        console.warn(
            "Backend Logout:",
            error?.message
        );
    }

    onLogout?.(reason);
}

/**
 * หยุดระบบ Session Manager
 */
export function stopSessionManager() {
    running = false;

    clearTimeout(idleTimer);
    clearTimeout(warningTimer);
    clearTimeout(backendTimer);
    clearTimeout(activityThrottleTimer);

    idleTimer = null;
    warningTimer = null;
    backendTimer = null;
    activityThrottleTimer = null;

    detachActivityListeners();

    if (channel) {
        channel.close();
        channel = null;
    }

    warningVisible = false;
}

/**
 * ตั้งค่า Broadcast Channel
 */
function setupBroadcastChannel() {
    if ("BroadcastChannel" in window) {
        channel = new BroadcastChannel(CHANNEL_NAME);

        channel.onmessage = event => {
            const data = event.data;

            if (!data) return;

            if (data.type === "SESSION_LOGOUT") {
                running = false;
                stopSessionManager();

                onLogout?.(
                    data.reason || "Session ถูกยกเลิกจากแท็บอื่น"
                );
            }

            if (data.type === "SESSION_ACTIVITY") {
                if (!running || loggingOut) return;

                lastActivity = Date.now();

                if (warningVisible) {
                    warningVisible = false;
                    onWarning?.(false);
                }

                scheduleTimers();
            }
        };

        return;
    }

    // Fallback
    if (!storageListenerAttached) {
        window.addEventListener(
            "storage",
            handleStorageEvent
        );

        storageListenerAttached = true;
    }
}

/**
 * แจ้งแท็บอื่นว่ามีกิจกรรม
 */
function broadcastActivity() {
    if (channel) {
        channel.postMessage({
            type: "SESSION_ACTIVITY"
        });
    }
}

/**
 * รับ Event จาก Local Storage
 */
function handleStorageEvent(event) {
    if (
        event.key === LOGOUT_STORAGE_KEY &&
        event.newValue
    ) {
        running = false;
        stopSessionManager();

        onLogout?.("ออกจากระบบจากแท็บอื่น");
    }
}
