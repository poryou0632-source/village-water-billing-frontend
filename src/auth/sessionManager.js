
import {
    getSession,
    extendSession,
    logoutUser
} from "../api/authApi.js";

// ========================================
// SESSION CONFIGURATION
// ========================================

// Idle Timeout: 30 นาที
const IDLE_TIMEOUT = 30 * 60 * 1000;

// แจ้งเตือนก่อนหมดเวลา 1 นาที
const WARNING_TIME = 60 * 1000;

// เริ่มตรวจสอบ/ต่ออายุเมื่อ Backend เหลือ 5 นาที
const EXTEND_THRESHOLD = 5 * 60 * 1000;

// ระยะเวลารอ Retry เมื่อ Backend มีปัญหา
const RETRY_DELAYS = [
    15 * 1000,
    30 * 1000,
    60 * 1000
];

// ไม่ลองต่ออายุเมื่อเหลือเวลาน้อยกว่านี้
const MIN_RETRY_TIME = 1000;

// ========================================
// ACTIVITY EVENTS
// ========================================

const ACTIVITY_EVENTS = [
    "click",
    "keydown",
    "mousedown",
    "touchstart",
    "scroll"
];

// ========================================
// MULTI-TAB CONFIGURATION
// ========================================

const CHANNEL_NAME = "smart-village-session";

const LOGOUT_STORAGE_KEY =
    "smart-village-session-logout";

const EXTEND_STORAGE_KEY =
    "smart-village-session-extended";

// ========================================
// TIMER REFERENCES
// ========================================

let idleTimer = null;
let warningTimer = null;
let backendTimer = null;
let retryTimer = null;

// ========================================
// SESSION STATE
// ========================================
let lastActivity = Date.now();

let backendExpiresAt = 0;

// เก็บ Session ID ปัจจุบัน เพื่อแยก Activity ของแต่ละ Session
let currentSessionId = null;

let running = false;
let startingPromise = null;

let warningVisible = false;
let extending = false;
let loggingOut = false;

let retryAttempt = 0;

let onWarning = null;
let onContinue = null;
let onLogout = null;

let channel = null;
let storageListenerAttached = false;

// ========================================
// ERROR HANDLING
// ========================================

function isSessionExpiredError(error) {
    const status = error?.status ?? error?.response?.status;
    const code =
        error?.details?.code ||
        error?.response?.data?.code ||
        error?.code ||
        error?.message;

    // 403 (เช่น INSUFFICIENT_PERMISSIONS) ไม่ใช่ Session หมดอายุ
    const sessionAuthCodes = new Set([
        "AUTH_REQUIRED",
        "TOKEN_MISSING",
        "SESSION_INVALID",
        "SESSION_EXPIRED",
        "TOKEN_INVALID",
        "USER_NOT_FOUND",
        "ACCOUNT_INACTIVE"
    ]);

    return (
        code === "SESSION_EXPIRED" ||
        (status === 401 && sessionAuthCodes.has(code))
    );
}

// ========================================
// SESSION TIME HELPERS
// ========================================

function getRemainingBackendTime() {
    return backendExpiresAt - Date.now();
}

function getRemainingIdleTime() {
    return (
        lastActivity +
        IDLE_TIMEOUT -
        Date.now()
    );
}

// ========================================
// PERSIST USER ACTIVITY
// ========================================

// สร้าง Key แยกตาม Session
function getActivityStorageKey() {
    if (!currentSessionId) {
        return null;
    }

    return `smart-village-activity-${currentSessionId}`;
}

// บันทึกเวลา Activity ล่าสุด
function saveLastActivity() {
    const key = getActivityStorageKey();

    if (!key) return;

    try {
        localStorage.setItem(key, String(lastActivity));
    } catch (error) {
        console.warn(
            "ไม่สามารถบันทึก Activity ได้:",
            error
        );
    }
}

// อ่านเวลา Activity ล่าสุด
function loadLastActivity() {
    const key = getActivityStorageKey();

    if (!key) {
        return null;
    }

    try {
        const savedActivity = Number(
            localStorage.getItem(key)
        );

        if (
            !Number.isFinite(savedActivity) ||
            savedActivity <= 0 ||
            savedActivity > Date.now()
        ) {
            return null;
        }

        return savedActivity;

    } catch (error) {
        console.warn(
            "ไม่สามารถอ่าน Activity ได้:",
            error
        );

        return null;
    }
}

function hasActiveIdleSession() {
    return getRemainingIdleTime() > 0;
}

function updateBackendExpiration(result) {
    const remainingSeconds = Number(
        result?.session?.RemainingSeconds
    );

    if (
        !Number.isFinite(remainingSeconds) ||
        remainingSeconds <= 0
    ) {
        return false;
    }

    backendExpiresAt =
        Date.now() + remainingSeconds * 1000;

    return true;
}

// ตรวจสอบ Session ตอนเริ่มต้น และ Retry เมื่อเป็นปัญหาเครือข่าย
// ลำดับ 15s, 30s, 60s แล้ววน 60s จนกว่าจะเชื่อมต่อได้
function waitForRetry(delay) {
    return new Promise(resolve => {
        setTimeout(resolve, delay);
    });
}

async function getSessionWithRetry() {
    let attempt = 0;

    while (!loggingOut) {
        try {
            return await getSession();
        } catch (error) {
            if (isSessionExpiredError(error)) {
                throw error;
            }

            const delayIndex = Math.min(
                attempt,
                RETRY_DELAYS.length - 1
            );
            const delay = RETRY_DELAYS[delayIndex];
            attempt++;

            console.warn(
                `ตรวจสอบ Session ไม่สำเร็จ จะลองใหม่ใน ${delay / 1000} วินาที`,
                error
            );

            await waitForRetry(delay);
        }
    }

    return null;
}

// ========================================
// START SESSION MANAGER
// ========================================

export async function startSessionManager(callbacks = {}) {

    if (running) {
        return true;
    }

    // ป้องกันการเริ่มต้น Session Manager ซ้ำ
    if (startingPromise) {
        return startingPromise;
    }

    startingPromise = (async () => {

        onWarning = callbacks.onWarning || null;
        onContinue = callbacks.onContinue || null;
        onLogout = callbacks.onLogout || null;

        loggingOut = false;

        let result;

        try {

            // ตรวจสอบ Session กับ Backend
            result = await getSessionWithRetry();

            if (loggingOut || !result) {
                return false;
            }

            if (!result?.active) {
                await forceLogout(
                    "Session หมดอายุแล้ว"
                );

                return false;
            }

            // ใช้เวลาคงเหลือจริงจาก Backend
            const validExpiration =
                updateBackendExpiration(result);

            if (!validExpiration) {
                await forceLogout(
                    "Session หมดอายุแล้ว"
                );

                return false;
            }

        } catch (error) {

            if (isSessionExpiredError(error)) {

                await forceLogout(
                    "Session หมดอายุหรือถูกยกเลิกแล้ว"
                );

                return false;
            }

            // หากเป็นปัญหาเครือข่าย ไม่ล้าง Token ทันที
            console.error(
                "ตรวจสอบ Session ไม่สำเร็จ:",
                error
            );

            throw error;
        }

        if (loggingOut) {
            return false;
        }

        running = true;

        warningVisible = false;
        retryAttempt = 0;

        // ใช้ Session ID จาก Backend
        currentSessionId = result?.session?.SessionID || null;

        // โหลดเวลา Activity จริงจาก localStorage
        const savedActivity = loadLastActivity();

        // หากมี Activity เดิม ให้ใช้เวลานั้น
        // หากไม่มี ให้เริ่มนับจากเวลาปัจจุบัน
        if (savedActivity !== null) {
            lastActivity = savedActivity;
        } else {
            lastActivity = Date.now();
            saveLastActivity();
        }
        // ตรวจสอบว่าหมดเวลา Idle ไปแล้วหรือไม่
        if (!hasActiveIdleSession()) {
            await forceLogout(
                "ไม่มีการใช้งานเกินเวลาที่กำหนด"
            );

            return false;
        }

        setupBroadcastChannel();

        attachActivityListeners();

        scheduleTimers();

        scheduleBackendCheck();

        return true;

    })();

    try {
        return await startingPromise;

    } finally {
        startingPromise = null;
    }
}

// ========================================
// ACTIVITY LISTENERS
// ========================================

function attachActivityListeners() {

    ACTIVITY_EVENTS.forEach(eventName => {

        window.addEventListener(
            eventName,
            handleUserActivity,
            { passive: true }
        );

    });
}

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

// ========================================
// USER ACTIVITY
// ========================================

function handleUserActivity() {

    if (!running || loggingOut) {
        return;
    }

    // บันทึกเวลา Activity ล่าสุด
    lastActivity = Date.now();

    // บันทึกลง localStorage เพื่อรองรับการ Refresh
    saveLastActivity();

    // แจ้งแท็บอื่นว่ามีการใช้งาน
    broadcastActivity();

    // ซ่อนคำเตือนเมื่อมีการใช้งาน
    if (warningVisible) {

        warningVisible = false;

        onWarning?.(false);
    }

    // ตั้งเวลา Idle ใหม่
    scheduleTimers();

    // ต่ออายุ Backend เมื่อเหลือไม่เกิน 5 นาที
    if (
        getRemainingBackendTime() <=
        EXTEND_THRESHOLD
    ) {
        extendBackendSession();
    }
}

// ========================================
// SESSION TIMERS
// ========================================

function scheduleTimers() {

    clearTimeout(idleTimer);

    clearTimeout(warningTimer);

    if (!running || loggingOut) {
        return;
    }

    const now = Date.now();

    const idleDeadline =
        lastActivity + IDLE_TIMEOUT;

    // ใช้เวลาที่หมดอายุก่อนระหว่าง Frontend และ Backend
    const actualDeadline = Math.min(
        idleDeadline,
        backendExpiresAt
    );

    const remaining = actualDeadline - now;

    if (remaining <= 0) {

        forceLogout(
            "Session หมดอายุแล้ว"
        );

        return;
    }

    // แจ้งเตือนก่อนหมดเวลา 1 นาที
    const warningDelay = Math.max(
        0,
        remaining - WARNING_TIME
    );

    warningTimer = setTimeout(() => {

        showWarning();

    }, warningDelay);

    // Logout เมื่อหมดเวลาจริง
    idleTimer = setTimeout(() => {

        forceLogout(
            "ไม่มีการใช้งานเกินเวลาที่กำหนด"
        );

    }, remaining);
}

// ========================================
// WARNING
// ========================================

function showWarning() {

    if (!running || loggingOut) {
        return;
    }

    const actualDeadline = Math.min(
        lastActivity + IDLE_TIMEOUT,
        backendExpiresAt
    );

    const remaining =
        actualDeadline - Date.now();

    if (remaining <= 0) {

        forceLogout(
            "Session หมดอายุแล้ว"
        );

        return;
    }

    // หากยังเหลือเวลามากกว่า 1 นาที
    // ให้ตั้งเวลาใหม่
    if (remaining > WARNING_TIME) {

        scheduleTimers();

        return;
    }

    warningVisible = true;

    onWarning?.(true);
}

// ========================================
// BACKEND SESSION CHECK
// ========================================

function scheduleBackendCheck() {

    clearTimeout(backendTimer);

    if (!running || loggingOut) {
        return;
    }

    const remaining =
        getRemainingBackendTime();

    if (remaining <= 0) {

        forceLogout(
            "Session หมดอายุแล้ว"
        );

        return;
    }

    // ตรวจสอบเมื่อเหลือไม่เกิน 5 นาที
    const delay = Math.max(
        1000,
        remaining - EXTEND_THRESHOLD
    );

    backendTimer = setTimeout(() => {

        if (!running || loggingOut) {
            return;
        }

        if (!hasActiveIdleSession()) {

            scheduleTimers();

            return;
        }

        extendBackendSession();

    }, delay);
}

// ========================================
// RETRY BACKEND EXTENSION
// ========================================

function scheduleRetry() {

    clearTimeout(retryTimer);

    if (!running || loggingOut || extending) {
        return;
    }

    const remaining =
        getRemainingBackendTime();

    // ไม่ลองใหม่หาก Backend หมดอายุแล้ว
    if (remaining <= 0) {

        forceLogout(
            "Session หมดอายุแล้ว"
        );

        return;
    }

    // ไม่ลองใหม่หาก Frontend หมดอายุแล้ว
    if (!hasActiveIdleSession()) {

        scheduleTimers();

        return;
    }

    const delayIndex = Math.min(
        retryAttempt,
        RETRY_DELAYS.length - 1
    );

    const retryDelay =
        RETRY_DELAYS[delayIndex];

    retryAttempt++;

    // ต้องลองใหม่ก่อน Backend หมดอายุ
    const safeDelay = Math.min(
        retryDelay,
        remaining - MIN_RETRY_TIME
    );

    if (safeDelay <= 0) {

        forceLogout(
            "Session หมดอายุแล้ว"
        );

        return;
    }

    retryTimer = setTimeout(() => {

        if (!running || loggingOut) {
            return;
        }

        if (!hasActiveIdleSession()) {

            scheduleTimers();

            return;
        }

        extendBackendSession();

    }, safeDelay);
}

// ========================================
// CROSS-TAB SESSION EXTENSION LOCK
// ========================================

async function withSessionExtensionLock(callback) {

    const execute = async () => {
        if (!running || loggingOut) {
            return {
                active: false,
                cancelled: true
            };
        }
        // ตรวจสอบสถานะ Session ล่าสุดจาก Backend
        const currentSession = await getSession();

        if (!running || loggingOut) {
            return {
                active: false,
                cancelled: true
            };
        }

        if (!currentSession?.active) {
            throw new Error("SESSION_EXPIRED");
        }

        const validExpiration =
            updateBackendExpiration(currentSession);

        if (!validExpiration) {
            throw new Error("SESSION_EXPIRED");
        }

        // เพิ่มตรงนี้
        if (!hasActiveIdleSession()) {
            return {
                active: false,
                idleExpired: true
            };
        }

        // ตรวจสอบว่าแท็บอื่นต่ออายุสำเร็จแล้วหรือยัง
        if (
            getRemainingBackendTime() >
            EXTEND_THRESHOLD
        ) {
            return {
                ...currentSession,
                skipped: true
            };
        }

        return await callback();
    };

    if (
        typeof navigator !== "undefined" &&
        navigator.locks?.request
    ) {
        return navigator.locks.request(
            "smart-village-session-extension",
            { mode: "exclusive" },
            execute
        );
    }

    return execute();
}

// ========================================
// EXTEND BACKEND SESSION
// ========================================

async function extendBackendSession() {
    if (!running || loggingOut || extending) {
        return false;
    }

    if (!hasActiveIdleSession()) {
        scheduleTimers();
        return false;
    }

    if (getRemainingBackendTime() <= 0) {
        await forceLogout("Session หมดอายุแล้ว");
        return false;
    }

    extending = true;
    clearTimeout(retryTimer);

    let shouldRetry = false;

    try {
        const result = await withSessionExtensionLock(
            () => extendSession()
        );

        if (result?.idleExpired) {
            await forceLogout(
                "ไม่มีการใช้งานเกินเวลาที่กำหนด"
            );
            return false;
        }

        if (result?.cancelled) {
            return false;
        }

        if (result?.skipped) {
            if (!running || loggingOut) {
                return false;
            }
            retryAttempt = 0;

            scheduleTimers();
            scheduleBackendCheck();
            return true;
        }

        if (!result?.active) {
            await forceLogout("ไม่สามารถต่ออายุ Session ได้");
            return false;
        }

        const validExpiration = updateBackendExpiration(result);

        if (!validExpiration) {
            await forceLogout("Session หมดอายุแล้ว");
            return false;
        }

        retryAttempt = 0;
        warningVisible = false;
        onWarning?.(false);

        broadcastSessionExtended();

        scheduleTimers();
        scheduleBackendCheck();

        return true;

    } catch (error) {
        if (isSessionExpiredError(error)) {
            await forceLogout("Session หมดอายุหรือถูกยกเลิกแล้ว");
            return false;
        }

        console.error(
            "ไม่สามารถต่ออายุ Session ได้:",
            error
        );

        shouldRetry = true;
        return false;

    } finally {
        extending = false;

        if (shouldRetry && running && !loggingOut) {
            scheduleRetry();
        }
    }
}

// ========================================
// USER CONTINUE SESSION
// ========================================

export async function continueSession() {

    if (
        !running ||
        loggingOut ||
        extending
    ) {
        return false;
    }

    if (!hasActiveIdleSession()) {
        await forceLogout(
            "ไม่มีการใช้งานเกินเวลาที่กำหนด"
        );
        return false;
    }

    extending = true;

    clearTimeout(retryTimer);

    let shouldRetry = false;

    try {

        const result = await withSessionExtensionLock(
            () => extendSession()
        );

        if (result?.idleExpired) {
            await forceLogout(
                "ไม่มีการใช้งานเกินเวลาที่กำหนด"
            );
            return false;
        }

        if (result?.cancelled) {
            return false;
        }

        if (result?.skipped) {
            if (!running || loggingOut) {
                return false;
            }

            lastActivity = Date.now();
            saveLastActivity();
            broadcastActivity();

            warningVisible = false;
            onWarning?.(false);

            broadcastSessionExtended();
            scheduleTimers();
            scheduleBackendCheck();
            onContinue?.();

            return true;
        }

        if (!result?.active) {

            await forceLogout(
                "ไม่สามารถต่ออายุ Session ได้"
            );

            return false;
        }

        const validExpiration =
            updateBackendExpiration(result);

        if (!validExpiration) {

            await forceLogout(
                "Session หมดอายุแล้ว"
            );

            return false;
        }

        lastActivity = Date.now();
        saveLastActivity();
        broadcastActivity();

        retryAttempt = 0;

        warningVisible = false;

        onWarning?.(false);

        // ซิงก์ Session กับแท็บอื่น
        broadcastSessionExtended();

        // ตั้งเวลา Session ใหม่
        scheduleTimers();

        scheduleBackendCheck();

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

        } else {

            // รอให้ปลดล็อก extending ก่อนจึง Retry
            shouldRetry = true;
        }

        return false;

    } finally {

        extending = false;

        // Retry หลังจากปลดล็อก extending แล้ว
        if (
            shouldRetry &&
            running &&
            !loggingOut
        ) {
            scheduleRetry();
        }
    }
}

function clearCurrentSessionActivity() {
    const activityKey = getActivityStorageKey();

    if (!activityKey) return;

    try {
        localStorage.removeItem(activityKey);
    } catch (error) {
        console.warn(
            "ไม่สามารถล้าง Activity ได้:",
            error
        );
    }

    currentSessionId = null;
}

// ========================================
// FORCE LOGOUT
// ========================================

export async function forceLogout(
    reason = "ออกจากระบบ"
) {

    if (loggingOut) {
        return;
    }

    loggingOut = true;

    running = false;

    // แจ้งแท็บอื่นก่อนปิด Channel
    if (channel) {

        try {

            channel.postMessage({
                type: "SESSION_LOGOUT",
                reason
            });

        } catch (error) {

            console.warn(
                "Broadcast Logout:",
                error
            );
        }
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
        // ไม่ให้ Storage Error ขัดขวาง Logout
    }

    stopSessionManager();

    clearCurrentSessionActivity();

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

// ========================================
// STOP SESSION MANAGER
// ========================================

export function stopSessionManager() {

    running = false;

    clearTimeout(idleTimer);

    clearTimeout(warningTimer);

    clearTimeout(backendTimer);

    clearTimeout(retryTimer);

    idleTimer = null;

    warningTimer = null;

    backendTimer = null;

    retryTimer = null;

    detachActivityListeners();

    if (channel) {

        channel.close();

        channel = null;
    }

    warningVisible = false;

    retryAttempt = 0;

}

// ========================================
// BROADCAST CHANNEL
// ========================================

function setupBroadcastChannel() {

    if ("BroadcastChannel" in window) {

        channel = new BroadcastChannel(
            CHANNEL_NAME
        );

        channel.onmessage = event => {

            const data = event.data;

            if (!data) {
                return;
            }

            if (data.type === "SESSION_LOGOUT") {

                if (loggingOut) {
                    return;
                }

                loggingOut = true;
                running = false;

                // หยุด Timer และ Event Listener
                stopSessionManager();

                // ล้าง Activity ของ Session ปัจจุบัน
                clearCurrentSessionActivity();

                // แจ้ง App ให้ Logout
                onLogout?.(
                    data.reason ||
                    "Session ถูกยกเลิกจากแท็บอื่น"
                );

                return;
            }
                
            if (data.type === "SESSION_ACTIVITY") {

                if (!running || loggingOut) {
                    return;
                }

                const activityTime = Number(data.time);

                if (
                    !Number.isFinite(activityTime) ||
                    activityTime <= lastActivity ||
                    activityTime > Date.now() ||
                    Date.now() - activityTime > IDLE_TIMEOUT
                ) {
                    return;
                }

                // อัปเดต Activity ล่าสุด
                lastActivity = activityTime;

                // บันทึก Activity ที่ได้รับจากแท็บอื่น
                saveLastActivity();

                if (warningVisible) {
                    warningVisible = false;
                    onWarning?.(false);
                }

                scheduleTimers();

                return;
            }

            // มีการต่ออายุ Session จากแท็บอื่น
            if (data.type === "SESSION_EXTENDED") {

                if (!running || loggingOut) {
                    return;
                }

                const remainingSeconds =
                    Number(data.remainingSeconds);

                if (
                    !Number.isFinite(remainingSeconds) ||
                    remainingSeconds <= 0
                ) {
                    return;
                }

                backendExpiresAt =
                    Date.now() + remainingSeconds * 1000;

                retryAttempt = 0;

                scheduleTimers();

                scheduleBackendCheck();
            }
        };

        return;
    }

    // Fallback สำหรับ Browser ที่ไม่รองรับ BroadcastChannel
    if (!storageListenerAttached) {

        window.addEventListener(
            "storage",
            handleStorageEvent
        );

        storageListenerAttached = true;
    }
}

// ========================================
// BROADCAST ACTIVITY
// ========================================

function broadcastActivity() {
    const data = {
        type: "SESSION_ACTIVITY",
        time: lastActivity
    };

    if (channel) {
        channel.postMessage(data);
        return;
    }

    // ใช้ Key เดียวกับ Activity ที่บันทึกไว้ เพื่อแยกแต่ละ Session
    const key = getActivityStorageKey();
    if (!key) return;

    try {
        localStorage.setItem(key, String(lastActivity));
    } catch {
        // ไม่ให้ Storage Error กระทบ Session
    }
}

function broadcastSessionExtended() {

    const remainingSeconds = Math.floor(
        getRemainingBackendTime() / 1000
    );

    const data = {
        type: "SESSION_EXTENDED",
        remainingSeconds,
        time: Date.now()
    };

    if (channel) {

        channel.postMessage(data);

        return;
    }

    try {

        localStorage.setItem(
            EXTEND_STORAGE_KEY,
            JSON.stringify(data)
        );

    } catch {
        // ไม่ให้ Storage Error กระทบ Session
    }
}

// ========================================
// STORAGE EVENT FALLBACK
// ========================================

function handleStorageEvent(event) {

    if (!event.newValue) {
        return;
    }

    if (event.key === LOGOUT_STORAGE_KEY) {

        if (loggingOut) {
            return;
        }

        let data = {};

        try {
            data = JSON.parse(event.newValue);
        } catch {
            // ใช้ข้อความ Default
        }

        loggingOut = true;
        running = false;

        stopSessionManager();

        clearCurrentSessionActivity();

        onLogout?.(
            data.reason ||
            "ออกจากระบบจากแท็บอื่น"
        );

        return;
    }

    if (!running || loggingOut) {
        return;
    }
    
    if (event.key === getActivityStorageKey()) {

        try {
            const activityTime = Number(event.newValue);

            if (
                !Number.isFinite(activityTime) ||
                activityTime <= lastActivity ||
                activityTime > Date.now() ||
                Date.now() - activityTime > IDLE_TIMEOUT
            ) {
                return;
            }

            lastActivity = activityTime;

            // บันทึก Activity จากแท็บอื่น
            saveLastActivity();

            if (warningVisible) {
                warningVisible = false;
                onWarning?.(false);
            }

            scheduleTimers();

        } catch (error) {
            console.warn(
                "อ่าน Activity จากแท็บอื่นไม่สำเร็จ:",
                error
            );
        }

        return;
    }

    // Session Extension จากแท็บอื่น
    if (event.key === EXTEND_STORAGE_KEY) {

        try {

            const data = JSON.parse(event.newValue);

            const remainingSeconds =
                Number(data.remainingSeconds);

            if (
                !Number.isFinite(remainingSeconds) ||
                remainingSeconds <= 0
            ) {
                return;
            }

            backendExpiresAt =
                Date.now() + remainingSeconds * 1000;

            retryAttempt = 0;

            scheduleTimers();

            scheduleBackendCheck();

        } catch (error) {

            console.warn(
                "อ่านข้อมูล Session จากแท็บอื่นไม่สำเร็จ:",
                error
            );
        }
    }
}
