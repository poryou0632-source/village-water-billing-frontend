
// src/js/app.js
// Application entry / router / authentication / session management

import { registerNavigate } from "./router.js";
import { initNavigation } from "./ui/navigation.js";
import { appStore } from "./state/store.js";
import { API_BASE_URL } from "../api/config.js";

import {
    mountLogin,
    getSavedUser,
    clearLoginSession
} from "../auth/login.js";

import {
    initializeLiff,
    liff
} from "../auth/lineLiff.js";

import { mountRegister } from "../auth/register.js";
import {
    verifyLinePasswordReset,
    confirmPasswordReset
} from "../api/authApi.js";
import {
    startSessionManager,
    continueSession,
    forceLogout,
    stopSessionManager
} from "../auth/sessionManager.js";

// -------------------------------------
// Staff / Admin Modules
// -------------------------------------

import { mountDashboardModule } from "../modules/dashboard/index.js";
import { mountCustomerModule } from "../modules/customer/index.js";
import { mountMeterModule } from "../modules/meter/index.js";
import {
    mountMeterHistoryModule
} from "../modules/meter/history/index.js";
import { mountBillingModule } from "../modules/billing/index.js";
import { mountPrintCenterModule } from "../modules/printCenter/index.js";
import { mountCollectionModule } from "../modules/collection/index.js";
import { mountAnalyticsModule } from "../modules/analytics/index.js";

import {
    mountMeterChangeRequestsModule
} from "../modules/meterChangeRequests/index.js";

import {
    mountRegistrationRequestsModule
} from "../modules/registrationRequests/index.js";

import {
    mountVerificationModule
} from "../modules/verification/verification.js";

// -------------------------------------
// Resident Modules
// -------------------------------------

import { mountResidentModule } from "../modules/resident/index.js";

import {
    mountResidentBillsModule
} from "../modules/resident/residentBills.js";

import {
    mountResidentPaymentModule
} from "../modules/resident/residentPayment.js";

import {
    mountResidentUsageModule
} from "../modules/resident/residentUsage.js";

import {
    mountResidentAccountModule
} from "../modules/resident/residentAccount.js";

import {
    mountPublicBillModule
} from "../modules/public/publicBill.js";
// -------------------------------------
// Module Configuration
// -------------------------------------

const MODULE_MOUNTERS = {
    dashboard: mountDashboardModule,
    customers: mountCustomerModule,
    meters: mountMeterModule,
    "meter-requests": mountMeterChangeRequestsModule,
    "registration-requests": mountRegistrationRequestsModule,
    "meter-history": mountMeterHistoryModule,
    billing: mountBillingModule,
    "print-center": mountPrintCenterModule,
    collection: mountCollectionModule,
    analytics: mountAnalyticsModule,
    verification: mountVerificationModule,

    resident: mountResidentModule,
    "resident-bills": mountResidentBillsModule,
    "resident-payment": mountResidentPaymentModule,
    "resident-usage": mountResidentUsageModule,
    "resident-account": mountResidentAccountModule
};

// -------------------------------------
// Page Titles
// -------------------------------------

const PAGE_TITLES = {
    dashboard: "Dashboard",
    customers: "จัดการผู้ใช้น้ำ",
    "registration-requests": "คำขอสมัครสมาชิก",
    meters: "บันทึกมิเตอร์น้ำ",
    "meter-history": "ประวัติการอ่านมิเตอร์",
    "meter-requests": "ตรวจคำร้องมิเตอร์",
    verification: "ตรวจสอบความถูกต้องของ OCR",
    billing: "การออกใบแจ้งหนี้",
    "print-center": "ศูนย์สั่งพิมพ์",
    collection: "รับชำระเงิน",
    analytics: "วิเคราะห์ข้อมูล",

    resident: "ภาพรวมของฉัน",
    "resident-bills": "บิลค่าน้ำและการชำระเงิน",
    "resident-payment": "การชำระเงิน",
    "resident-usage": "ประวัติการใช้น้ำ",
    "resident-account": "บัญชีของฉัน"
};

// -------------------------------------
// Role Configuration
// -------------------------------------

const RESIDENT_ROUTES = [
    "resident",
    "resident-bills",
    "resident-payment",
    "resident-usage",
    "resident-account"
];

const VERIFICATION_ROLES = [
    "Admin",
    "MeterReader",
    "Collector"
];

// -------------------------------------
// Application State
// -------------------------------------

let activeCleanup = null;
let loginCleanup = null;

let navigationInitialized = false;
let residentNavigationInitialized = false;

let apiStatusInterval = null;
let routeGeneration = 0;

let sessionStarting = false;
let sessionWarningElement = null;
let sessionWarningStyle = null;

let handlingSessionExpiry = false;
let logoutInProgress = false;

// -------------------------------------
// DOM Elements
// -------------------------------------

const content = document.getElementById("content");
const sidebar = document.getElementById("sidebar");
const topbar = document.querySelector(".topbar");

const hamburgerButton = document.getElementById("hamburgerBtn");

const logoutButton = document.getElementById("logout-btn");

const residentBottomNav = document.getElementById(
    "residentBottomNav"
);

const pageTitle = document.getElementById("pageTitle");

// -------------------------------------
// Global Session Expiry Event
// -------------------------------------

async function handleAuthSessionExpired(event) {
    if (handlingSessionExpiry || logoutInProgress) return;

    handlingSessionExpiry = true;

    const reason =
        event?.detail?.message ||
        "Session หมดอายุหรือถูกยกเลิกแล้ว กรุณาเข้าสู่ระบบใหม่";

    try {
        await forceLogout(reason);
    } finally {
        handlingSessionExpiry = false;
    }
}

// รับ Event จาก config.js เมื่อ Backend ตอบ 401 SESSION_EXPIRED
window.addEventListener(
    "auth:session-expired",
    handleAuthSessionExpired
);

// -------------------------------------
// Page Title Helper
// -------------------------------------

function updatePageTitle(route) {
    if (!pageTitle) return;

    pageTitle.textContent =
        PAGE_TITLES[route] || "Dashboard";
}

// -------------------------------------
// Layout Helpers
// -------------------------------------

function setElementVisible(element, visible) {
    if (!element) return;

    element.hidden = !visible;
    element.style.display = visible ? "" : "none";
}

function applyResidentLayout(isResident) {
    setElementVisible(sidebar, !isResident);
    setElementVisible(hamburgerButton, !isResident);
    setElementVisible(topbar, true);
    setElementVisible(residentBottomNav, isResident);

    document.body.classList.toggle(
        "resident-layout",
        isResident
    );

    document.body.classList.toggle(
        "staff-layout",
        !isResident
    );
}

function hideApplicationNavigation() {
    setElementVisible(sidebar, false);
    setElementVisible(hamburgerButton, false);
    setElementVisible(topbar, false);
    setElementVisible(residentBottomNav, false);

    document.body.classList.remove(
        "resident-layout",
        "staff-layout"
    );
}

// -------------------------------------
// Session Warning UI
// -------------------------------------

function createSessionWarning() {
    if (sessionWarningElement) {
        return sessionWarningElement;
    }

    sessionWarningStyle = document.createElement("style");

    sessionWarningStyle.textContent = `
        .session-warning-overlay {
            position: fixed;
            inset: 0;
            z-index: 99999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(15, 23, 42, 0.58);
            backdrop-filter: blur(4px);
        }

        .session-warning-overlay[hidden] {
            display: none !important;
        }

        .session-warning-card {
            width: 100%;
            max-width: 420px;
            padding: 30px 26px;
            border-radius: 20px;
            background: #ffffff;
            color: #1e293b;
            text-align: center;
            box-shadow: 0 20px 60px rgba(0,0,0,0.2);
            font-family: inherit;
        }

        .session-warning-icon {
            width: 66px;
            height: 66px;
            margin: 0 auto 16px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: #fff7ed;
            color: #ea580c;
            font-size: 32px;
        }

        .session-warning-card h2 {
            margin: 0 0 12px;
            font-size: 22px;
        }

        .session-warning-card p {
            margin: 0 0 20px;
            color: #64748b;
            line-height: 1.7;
        }

        .session-warning-countdown {
            margin-bottom: 22px;
            color: #ea580c;
            font-size: 16px;
            font-weight: 700;
        }

        .session-warning-button {
            width: 100%;
            min-height: 48px;
            border: 0;
            border-radius: 12px;
            background: #0284c7;
            color: #ffffff;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
        }

        .session-warning-button:disabled {
            opacity: 0.6;
            cursor: wait;
        }

        .session-warning-logout {
            display: block;
            width: 100%;
            margin-top: 12px;
            padding: 10px;
            border: 0;
            background: transparent;
            color: #64748b;
            cursor: pointer;
        }
    `;

    document.head.appendChild(sessionWarningStyle);

    sessionWarningElement = document.createElement("div");

    sessionWarningElement.className =
        "session-warning-overlay";

    sessionWarningElement.hidden = true;

    sessionWarningElement.innerHTML = `
        <div
            class="session-warning-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sessionWarningTitle"
        >
            <div class="session-warning-icon">⏱</div>

            <h2 id="sessionWarningTitle">
                กำลังจะออกจากระบบ
            </h2>

            <p>
                คุณไม่มีการใช้งานระบบมาระยะหนึ่งแล้ว
                ระบบจะออกจากระบบอัตโนมัติในอีก 1 นาที
            </p>

            <div
                class="session-warning-countdown"
                id="sessionWarningCountdown"
            >
                เหลือเวลาอีก 1 นาที
            </div>

            <button
                type="button"
                class="session-warning-button"
                id="continueSessionButton"
            >
                ใช้งานต่อ
            </button>

            <button
                type="button"
                class="session-warning-logout"
                id="sessionLogoutButton"
            >
                ออกจากระบบ
            </button>
        </div>
    `;

    document.body.appendChild(sessionWarningElement);

    const continueButton =
        sessionWarningElement.querySelector(
            "#continueSessionButton"
        );

    const logoutWarningButton =
        sessionWarningElement.querySelector(
            "#sessionLogoutButton"
        );

    continueButton?.addEventListener(
        "click",
        handleContinueSession
    );

    logoutWarningButton?.addEventListener(
        "click",
        () => logout()
    );

    return sessionWarningElement;
}

// -------------------------------------
// Session Warning Countdown
// -------------------------------------

let warningCountdownInterval = null;

function showSessionWarning(show) {
    const modal = createSessionWarning();

    modal.hidden = !show;

    clearInterval(warningCountdownInterval);
    warningCountdownInterval = null;

    if (!show) return;

    const countdown =
        modal.querySelector("#sessionWarningCountdown");

    const continueButton =
        modal.querySelector("#continueSessionButton");

    let remainingSeconds = 60;

    function updateCountdown() {
        if (!countdown) return;

        const minutes = Math.floor(remainingSeconds / 60);
        const seconds = remainingSeconds % 60;

        countdown.textContent =
            minutes > 0
                ? `เหลือเวลาอีก ${minutes} นาที ${seconds} วินาที`
                : `เหลือเวลาอีก ${seconds} วินาที`;
    }

    updateCountdown();

    warningCountdownInterval = setInterval(() => {
        remainingSeconds--;
        updateCountdown();

        if (remainingSeconds <= 0) {
            clearInterval(warningCountdownInterval);
            warningCountdownInterval = null;
        }
    }, 1000);

    continueButton?.focus();
}

 // -------------------------------------
 // Continue Session
 // -------------------------------------

async function handleContinueSession() {
    const button = sessionWarningElement?.querySelector(
        "#continueSessionButton"
    );

    if (!button || button.disabled) return;

    button.disabled = true;
    button.textContent = "กำลังต่ออายุ Session...";

    try {
        const success = await continueSession();

        if (success) {
            // ต่ออายุสำเร็จ ปิดหน้าต่างแจ้งเตือน
            showSessionWarning(false);

            button.textContent = "ใช้งานต่อ";
            return;
        }

        // ต่ออายุไม่สำเร็จ
        button.textContent = "ต่ออายุไม่สำเร็จ - ลองอีกครั้ง";

    } catch (error) {
        console.error(
            "[SESSION] Continue session failed:",
            error
        );

        button.textContent = "เชื่อมต่อไม่สำเร็จ - ลองอีกครั้ง";

    } finally {
        // เปิดให้กดลองใหม่
        if (button.isConnected) {
            button.disabled = false;
        }
    }
}

// -------------------------------------
// Session Logout Handler
// -------------------------------------

function handleSessionLogout(reason = "Session หมดอายุ") {
    console.info("Session logout:", reason);

    stopSessionManager();

    clearInterval(warningCountdownInterval);
    warningCountdownInterval = null;

    showSessionWarning(false);

    routeGeneration++;

    clearLoginSession();
    clearLINERegistrationState();

    activeCleanup?.();
    activeCleanup = null;

    loginCleanup?.();
    loginCleanup = null;

    if (apiStatusInterval) {
        clearInterval(apiStatusInterval);
        apiStatusInterval = null;
    }

    hideApplicationNavigation();

    // หน้า Public Bill ไม่ควรถูกเปลี่ยน URL ไปหน้า Login
    if (!isPublicBillRoute()) {
        setAuthPage("login");
        showLoginScreen();

        const errorBox = content?.querySelector("#loginError");

        if (errorBox) {
            errorBox.textContent =
                reason || "Session หมดอายุ กรุณาเข้าสู่ระบบใหม่";

            errorBox.hidden = false;
        }

        return;
    }

    // คงหน้า Public Bill ไว้
    mountProtectedPublicBill(getPublicBillToken());
}

// -------------------------------------
// Start Session Management
// -------------------------------------

async function initializeSessionManagement() {
    if (sessionStarting) return false;

    sessionStarting = true;

    try {
        const started = await startSessionManager({
            onWarning(show) {
                showSessionWarning(show);
            },

            onContinue() {
                showSessionWarning(false);
            },

            onLogout(reason) {
                handleSessionLogout(reason);
            }
        });

        return started;

    } catch (error) {
        console.error(
            "Cannot initialize session:",
            error
        );

        showSessionConnectionError();

        return false;

    } finally {
        sessionStarting = false;
    }
}


// -------------------------------------
// Session Connection Error
// -------------------------------------

function showSessionConnectionError() {
    hideApplicationNavigation();

    if (!content) return;

    content.innerHTML = `
        <div class="card">
            <div class="empty-state">
                <h3>ไม่สามารถตรวจสอบ Session ได้</h3>

                <p>
                    กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต
                    แล้วลองใหม่อีกครั้ง
                </p>

                <button
                    type="button"
                    class="btn btn-primary"
                    id="retrySessionButton"
                >
                    ลองอีกครั้ง
                </button>

                <button
                    type="button"
                    class="btn btn-secondary"
                    id="backToLoginButton"
                >
                    กลับไปหน้าเข้าสู่ระบบ
                </button>
            </div>
        </div>
    `;

    // -------------------------------------
    // Retry Session
    // -------------------------------------

    content
        .querySelector("#retrySessionButton")
        ?.addEventListener("click", async () => {
            const retryButton = content.querySelector(
                "#retrySessionButton"
            );

            const backButton = content.querySelector(
                "#backToLoginButton"
            );

            if (retryButton) {
                retryButton.disabled = true;
                retryButton.textContent = "กำลังตรวจสอบ...";
            }

            if (backButton) {
                backButton.disabled = true;
            }

            try {
                // หยุด Session Manager ตัวเดิมก่อนเริ่มตรวจสอบใหม่
                stopSessionManager();

                // ตรวจสอบ Session และเปิดหน้าหลักอีกครั้ง
                await showAuthenticatedApp();

            } catch (error) {
                console.error(
                    "Retry session verification failed:",
                    error
                );

                // หากยังอยู่หน้าแจ้งเตือน ให้แสดงปุ่มลองใหม่อีกครั้ง
                if (content?.isConnected) {
                    showSessionConnectionError();
                }

            } finally {
                // คืนค่าปุ่ม เฉพาะกรณีที่ยังเป็นปุ่มเดิม
                if (retryButton?.isConnected) {
                    retryButton.disabled = false;
                    retryButton.textContent = "ลองอีกครั้ง";
                }

                if (backButton?.isConnected) {
                    backButton.disabled = false;
                }
            }
        });

    // -------------------------------------
    // Back to Login
    // -------------------------------------

    content
        .querySelector("#backToLoginButton")
        ?.addEventListener("click", () => {
            logout();
        });
}

// -------------------------------------
// Resident Bottom Navigation
// -------------------------------------

function initResidentBottomNavigation() {
    if (
        !residentBottomNav ||
        residentNavigationInitialized
    ) {
        return;
    }

    residentBottomNav
        .querySelectorAll("[data-resident-route]")
        .forEach(button => {
            button.addEventListener("click", () => {
                const route = button.dataset.residentRoute;

                if (!route) return;

                mountRoute(route);
            });
        });

    residentNavigationInitialized = true;
}

function updateResidentBottomNavigation(route) {
    if (!residentBottomNav) return;

    residentBottomNav
        .querySelectorAll("[data-resident-route]")
        .forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.residentRoute === route
            );
        });
}

// -------------------------------------
// LINE Registration State
// -------------------------------------

function isReturningFromLINE() {
    try {
        const hasSessionFlag =
            sessionStorage.getItem(
                "svb_register_after_line_login"
            ) === "1";

        const hasPersistentFlag =
            localStorage.getItem(
                "svb_register_after_line_login"
            ) === "1";

        const url = new URL(window.location.href);

        const hasUrlFlag =
            url.searchParams.get("svb_line_register") === "1";

        return (
            hasSessionFlag ||
            hasPersistentFlag ||
            hasUrlFlag
        );

    } catch (error) {
        console.warn(
            "Cannot read LINE registration state:",
            error
        );

        return false;
    }
}

function clearLINERegistrationState() {
    try {
        sessionStorage.removeItem(
            "svb_register_after_line_login"
        );

        localStorage.removeItem(
            "svb_register_after_line_login"
        );

        const url = new URL(window.location.href);

        if (url.searchParams.has("svb_line_register")) {
            url.searchParams.delete("svb_line_register");

            window.history.replaceState(
                {},
                document.title,
                url.pathname + url.search + url.hash
            );
        }

    } catch (error) {
        console.warn(
            "Cannot clear LINE registration state:",
            error
        );
    }
}
// -------------------------------------
// Public Bill QR Route
// -------------------------------------

function isPublicBillRoute() {
    const url = new URL(window.location.href);
    return url.searchParams.get("page") === "public-bill";
}

function getPublicBillToken() {
    const url = new URL(window.location.href);

    if (url.searchParams.get("page") !== "public-bill") {
        return null;
    }

    return url.searchParams.get("token");
}

// -------------------------------------
// Authentication Page URL
// -------------------------------------

function setAuthPage(page) {
    const url = new URL(window.location.href);

    url.searchParams.set("page", page);

    window.history.replaceState(
        {},
        document.title,
        url.pathname + url.search + url.hash
    );
}

function getRequestedAuthPage() {
    const url = new URL(window.location.href);
    const page = url.searchParams.get("page");

    return [
        "login",
        "register",
        "forgot-password"
    ].includes(page)
        ? page
        : null;
}

function getRequestedResidentRoute() {
    const url = new URL(window.location.href);
    const requestedRoute = url.searchParams.get("menu");

    const allowedRoutes = [
        "resident",
        "resident-bills",
        "resident-payment",
        "resident-usage",
        "resident-account"
    ];

    return allowedRoutes.includes(requestedRoute)
        ? requestedRoute
        : null;
}

function updateResidentRouteInUrl(route) {
    const allowedRoutes = [
        "resident",
        "resident-bills",
        "resident-payment",
        "resident-usage",
        "resident-account"
    ];

    if (!allowedRoutes.includes(route)) return;

    const url = new URL(window.location.href);

    url.searchParams.set("menu", route);

    window.history.replaceState(
        {},
        document.title,
        url.pathname + url.search + url.hash
    );
}

// -------------------------------------
// Logout Button Event
// -------------------------------------

if (logoutButton) {
    logoutButton.addEventListener("click", () => {
        const confirmed = window.confirm(
            "คุณต้องการออกจากระบบหรือไม่?"
        );

        if (confirmed) {
            logout();
        }
    });
}

// -------------------------------------
// Login Screen
// -------------------------------------
function showLoginScreen(lineLoginSuccess = false) {
    routeGeneration++;

    activeCleanup?.();
    activeCleanup = null;

    loginCleanup?.();
    loginCleanup = null;

    hideApplicationNavigation();

    loginCleanup = mountLogin(
        content,

        // 1. Login สำเร็จ
        () => {
            loginCleanup?.();
            loginCleanup = null;

            showAuthenticatedApp();
        },

        // 2. สมัครสมาชิก
        () => {
            setAuthPage("register");
            showRegisterScreen(true);
        },

        // 3. สถานะ LINE Registration
        lineLoginSuccess,

        // 4. ลืมรหัสผ่าน
        () => {
            console.log("[AUTH] Forgot password clicked");

            // ส่วนนี้จะเชื่อมไปหน้า Reset Password
            showForgotPasswordScreen();
        }
    );
}

// -------------------------------------
// Register Screen
// -------------------------------------

function showRegisterScreen(autoStartLine = true) {
    routeGeneration++;

    activeCleanup?.();
    activeCleanup = null;

    loginCleanup?.();
    loginCleanup = null;

    hideApplicationNavigation();

    loginCleanup = mountRegister(
        content,

        // กลับไปหน้า Login
        () => {
            clearLINERegistrationState();

            setAuthPage("login");

            showLoginScreen();
        },

        autoStartLine
    );
}
// -------------------------------------
// Forgot Password Screen
// -------------------------------------

function showForgotPasswordScreen() {
    routeGeneration++;

    activeCleanup?.();
    activeCleanup = null;

    loginCleanup?.();
    loginCleanup = null;

    hideApplicationNavigation();

    let resetToken = null;
    let isProcessing = false;

    const savedUsername =
        sessionStorage.getItem("svb_reset_username") || "";

    function getResponseData(response) {
        return response?.data ?? response;
    }

    function getErrorMessage(error) {
        return (
            error?.response?.data?.message ||
            error?.data?.message ||
            error?.message ||
            "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง"
        );
    }

    function renderUsernameForm(message = "") {       
        content.innerHTML = `
            <div class="login-page">
                <div class="login-card forgot-password-card">

                    <div class="login-logo">💧</div>

                    <h1>ลืมรหัสผ่าน?</h1>

                    <div class="login-village-name">
                        ระบบจัดการค่าน้ำประปา
                    </div>

                    <p class="login-subtitle">
                        หมู่บ้านโสกเดื่อ<br>
                        กรุณากรอกชื่อผู้ใช้และยืนยันตัวตนผ่าน LINE
                        ที่ผูกไว้กับบัญชีของคุณ
                    </p>

                    <form id="forgotPasswordForm">

                        <label for="resetUsername">
                            ชื่อผู้ใช้
                        </label>

                        <input
                            type="text"
                            id="resetUsername"
                            placeholder="กรอกชื่อผู้ใช้"
                            maxlength="50"
                            autocomplete="username"
                            required
                        >

                        <div
                            id="forgotPasswordError"
                            class="forgot-password-error"
                            role="alert"
                        ></div>

                        <button
                            type="submit"
                            id="verifyLineResetButton"
                            class="forgot-primary-button"
                        >
                            ยืนยันตัวตนผ่าน LINE
                        </button>

                        <button
                            type="button"
                            id="backToLoginButton"
                            class="forgot-back-button"
                        >
                            ← กลับไปหน้าเข้าสู่ระบบ
                        </button>

                    </form>
                </div>
            </div>
        `;


        const usernameInput =
            content.querySelector("#resetUsername");

        const form =
            content.querySelector("#forgotPasswordForm");

        const errorBox =
            content.querySelector("#forgotPasswordError");

        const verifyButton =
            content.querySelector("#verifyLineResetButton");

        const backButton =
            content.querySelector("#backToLoginButton");

        usernameInput.value = savedUsername;

        if (message) {
            errorBox.textContent = message;
        }

        form.addEventListener("submit", handleVerifyLine);

        backButton.addEventListener("click", backToLogin);

        async function handleVerifyLine(event) {
            event.preventDefault();

            if (isProcessing) return;

            const Username = usernameInput.value.trim();

            if (!Username) {
                errorBox.textContent =
                    "กรุณากรอก Username";

                return;
            }

            if (Username.length > 50) {
                errorBox.textContent =
                    "Username ต้องไม่เกิน 50 ตัวอักษร";

                return;
            }

            sessionStorage.setItem(
                "svb_reset_username",
                Username
            );

            isProcessing = true;
            verifyButton.disabled = true;
            verifyButton.textContent = "กำลังตรวจสอบ...";

            try {
                await initializeLiff();

                // หากยังไม่ได้ Login LINE
                // ให้เข้าสู่ระบบและกลับมายังหน้าเดิม
                if (!liff.isLoggedIn()) {
                    const url = new URL(window.location.href);
                    url.searchParams.set(
                        "page",
                        "forgot-password"
                    );

                    window.history.replaceState(
                        {},
                        document.title,
                        url.pathname + url.search + url.hash
                    );

                    liff.login({
                        redirectUri: url.toString()
                    });

                    return;
                }

                // ใช้ LINE ID Token เท่านั้น
                const lineIdToken = liff.getIDToken();

                if (!lineIdToken) {
                    throw new Error(
                        "ไม่สามารถรับข้อมูลยืนยันตัวตนจาก LINE ได้ กรุณาเข้าสู่ระบบ LINE ใหม่"
                    );
                }

                const response = await verifyLinePasswordReset(
                    Username,
                    lineIdToken
                );

                const data = getResponseData(response);

                if (!data?.resetToken) {
                    throw new Error(
                        data?.message ||
                        "ไม่สามารถยืนยันตัวตนได้"
                    );
                }

                resetToken = data.resetToken;

                // ล้าง Event Listener ของหน้าเดิม
                loginCleanup?.();

                // แสดงหน้าตั้งรหัสผ่านใหม่
                loginCleanup = renderNewPasswordForm();

            } catch (error) {
                console.error(
                    "[PASSWORD RESET] Verification failed:",
                    error
                );

                errorBox.textContent =
                    getErrorMessage(error);

            } finally {
                isProcessing = false;

                if (verifyButton.isConnected) {
                    verifyButton.disabled = false;
                    verifyButton.textContent =
                        "ยืนยันตัวตนผ่าน LINE";
                }
            }
        }

        function backToLogin() {
            sessionStorage.removeItem("svb_reset_username");
            setAuthPage("login");
            showLoginScreen();
        }

        return () => {
            form.removeEventListener(
                "submit",
                handleVerifyLine
            );

            backButton.removeEventListener(
                "click",
                backToLogin
            );
        };
    }

    function renderNewPasswordForm() {      
        content.innerHTML = `
            <div class="login-page">
                <div class="login-card forgot-password-card">

                    <div class="login-logo">🔐</div>

                    <h1>ตั้งรหัสผ่านใหม่</h1>

                    <div class="login-village-name">
                        ระบบจัดการค่าน้ำประปา
                    </div>

                    <p class="login-subtitle">
                        ยืนยันตัวตนผ่าน LINE สำเร็จแล้ว<br>
                        กรุณากำหนดรหัสผ่านใหม่
                    </p>

                    <form id="newPasswordForm">

                        <label for="newPassword">
                            รหัสผ่านใหม่
                        </label>

                        <input
                            type="password"
                            id="newPassword"
                            placeholder="กรอกรหัสผ่านใหม่"
                            minlength="8"
                            autocomplete="new-password"
                            required
                        >

                        <label for="confirmNewPassword">
                            ยืนยันรหัสผ่านใหม่
                        </label>

                        <input
                            type="password"
                            id="confirmNewPassword"
                            placeholder="กรอกรหัสผ่านอีกครั้ง"
                            minlength="8"
                            autocomplete="new-password"
                            required
                        >

                        <div
                            id="resetPasswordError"
                            class="forgot-password-error"
                            role="alert"
                        ></div>

                        <button
                            type="submit"
                            id="confirmResetButton"
                            class="forgot-primary-button"
                        >
                            เปลี่ยนรหัสผ่าน
                        </button>

                        <button
                            type="button"
                            id="cancelResetButton"
                            class="forgot-back-button"
                        >
                            ยกเลิก
                        </button>

                    </form>
                </div>
            </div>
        `;


        const form =
            content.querySelector("#newPasswordForm");

        const passwordInput =
            content.querySelector("#newPassword");

        const confirmInput =
            content.querySelector("#confirmNewPassword");

        const errorBox =
            content.querySelector("#resetPasswordError");

        const submitButton =
            content.querySelector("#confirmResetButton");

        const cancelButton =
            content.querySelector("#cancelResetButton");

        form.addEventListener("submit", handleConfirmReset);

        cancelButton.addEventListener("click", cancelReset);

        async function handleConfirmReset(event) {
            event.preventDefault();

            if (isProcessing) return;

            const newPassword = passwordInput.value;
            const confirmPassword = confirmInput.value;

            if (newPassword.length < 8) {
                errorBox.textContent =
                    "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร";

                return;
            }

            if (
                new TextEncoder().encode(newPassword).length > 72
            ) {
                errorBox.textContent =
                    "รหัสผ่านต้องมีขนาดไม่เกิน 72 bytes";

                return;
            }

            if (newPassword !== confirmPassword) {
                errorBox.textContent =
                    "รหัสผ่านทั้งสองช่องไม่ตรงกัน";

                return;
            }

            if (!resetToken) {
                errorBox.textContent =
                    "ไม่พบข้อมูลยืนยันการรีเซ็ตรหัสผ่าน กรุณาเริ่มใหม่";

                return;
            }

            isProcessing = true;
            submitButton.disabled = true;
            submitButton.textContent = "กำลังเปลี่ยนรหัสผ่าน...";

            try {
                const response = await confirmPasswordReset(
                    resetToken,
                    newPassword
                );

                const data = getResponseData(response);

                if (data?.success === false) {
                    throw new Error(
                        data.message || "เปลี่ยนรหัสผ่านไม่สำเร็จ"
                    );
                }

                resetToken = null;

                sessionStorage.removeItem(
                    "svb_reset_username"
                );

                setAuthPage("login");
                showLoginScreen();

                const loginError =
                    content.querySelector("#loginError");

                if (loginError) {
                    loginError.textContent =
                        data?.message ||
                        "เปลี่ยนรหัสผ่านสำเร็จ กรุณาเข้าสู่ระบบใหม่";

                    loginError.hidden = false;
                }

            } catch (error) {
                console.error(
                    "[PASSWORD RESET] Change password failed:",
                    error
                );

                errorBox.textContent =
                    getErrorMessage(error);

            } finally {
                isProcessing = false;

                if (submitButton.isConnected) {
                    submitButton.disabled = false;
                    submitButton.textContent =
                        "เปลี่ยนรหัสผ่าน";
                }
            }
        }

        function cancelReset() {
            resetToken = null;

            sessionStorage.removeItem(
                "svb_reset_username"
            );

            setAuthPage("login");
            showLoginScreen();
        }

        return () => {
            form.removeEventListener(
                "submit",
                handleConfirmReset
            );

            cancelButton.removeEventListener(
                "click",
                cancelReset
            );
        };
    }

    loginCleanup = renderUsernameForm();
}
// -------------------------------------
// Navigation Menu Visibility
// -------------------------------------

function updateNavigationVisibility(role) {
    document
        .querySelectorAll(".nav-item[data-route]")
        .forEach(item => {
            const route = item.dataset.route;
            const requiredRole = item.dataset.role;

            if (role === "Resident") {
                item.hidden =
                    !RESIDENT_ROUTES.includes(route) ||
                    requiredRole !== "Resident";

            } else if (requiredRole) {
                item.hidden = requiredRole !== role;

            } else {
                item.hidden = false;
            }

            item.classList.remove("active");
        });
}

// -------------------------------------
// Mount Protected Public Bill
// -------------------------------------

async function mountProtectedPublicBill(publicToken) {
    hideApplicationNavigation();

    activeCleanup?.();
    activeCleanup = null;

    loginCleanup?.();
    loginCleanup = null;

    routeGeneration++;

    try {
        const cleanup = await mountPublicBillModule(
            content,
            publicToken
        );

        activeCleanup =
            typeof cleanup === "function"
                ? cleanup
                : null;

    } catch (error) {
        console.error(
            "[PUBLIC BILL] Cannot mount protected bill:",
            error
        );

        if (content) {
            content.innerHTML = `
                <div class="card">
                    <div class="empty-state">
                        <h3>ไม่สามารถเปิดใบแจ้งค่าน้ำได้</h3>
                        <p>
                            กรุณาลองใหม่อีกครั้ง
                        </p>
                    </div>
                </div>
            `;
        }
    }
}

// -------------------------------------
// Authenticated Application
// -------------------------------------

async function showAuthenticatedApp() {
    loginCleanup?.();
    loginCleanup = null;

    const user = getSavedUser();

    if (!user) {
        showLoginScreen();
        return;
    }

    // ตรวจสอบ Session กับ Backend ก่อนแสดงหน้าหลัก
    const sessionValid =
        await initializeSessionManagement();

    if (!sessionValid) {
        return;
    }

    // ตรวจสอบข้อมูลผู้ใช้อีกครั้งหลังตรวจ Session
    const currentUser = getSavedUser();

    if (!currentUser) {
        return;
    }

    // หากเข้ามาจาก QR Code ให้เปิดบิลเดิม
    // หลังตรวจสอบ Session กับ Backend สำเร็จแล้ว
    if (isPublicBillRoute()) {
        // QR Bill อนุญาตเฉพาะลูกบ้าน
        if (currentUser.Role !== "Resident") {
            hideApplicationNavigation();

            content.innerHTML = `
                <div class="card">
                    <div class="empty-state">
                        <h3>ไม่มีสิทธิ์เข้าถึงใบแจ้งค่าน้ำ</h3>
                        <p>
                            หน้านี้สงวนสิทธิ์สำหรับบัญชีลูกบ้านเท่านั้น
                        </p>
                    </div>
                </div>
            `;
            return;
        }

        const publicToken = getPublicBillToken();

        await mountProtectedPublicBill(publicToken);
        return;
    }

    const role = currentUser.Role;
    const isResident = role === "Resident";

    applyResidentLayout(isResident);

    if (!navigationInitialized) {
        initNavigation(
            route => mountRoute(route),
            currentUser
        );

        registerNavigate(route => {
            mountRoute(route);
        });

        navigationInitialized = true;
    }

    updateNavigationVisibility(role);

    if (isResident) {
        initResidentBottomNavigation();
    }

    
    const requestedRoute = getRequestedResidentRoute();

    const homeRoute = isResident
        ? (requestedRoute || "resident")
        : "dashboard";

    mountRoute(homeRoute);


    checkApiStatus();

    if (!apiStatusInterval) {
        apiStatusInterval = setInterval(
            checkApiStatus,
            30000
        );
    }
}

// -------------------------------------
// Module Router
// -------------------------------------

async function mountRoute(requestedRoute) {
    const user = getSavedUser();
    const role = user?.Role;

    let route = requestedRoute;

    if (!user) {
        showLoginScreen();
        return;
    }

    const isResident = role === "Resident";

    applyResidentLayout(isResident);

    if (isResident) {
        if (!RESIDENT_ROUTES.includes(route)) {
            route = "resident";
        }

    } else {
        if (RESIDENT_ROUTES.includes(route)) {
            route = "dashboard";
        }
    }

    if (
        route === "meter-history" &&
        !["Admin", "MeterReader", "Collector"].includes(role)
    ) {
        route = "dashboard";
    }

    if (
        route === "registration-requests" &&
        role !== "Admin"
    ) {
        route = "dashboard";
    }

    if (
        route === "verification" &&
        !VERIFICATION_ROLES.includes(role)
    ) {
        route = "dashboard";
    }

    // บันทึกหน้าปัจจุบันของลูกบ้านลง URL
    // เพื่อให้เปิดหน้าเดิมได้เมื่อ Refresh
    if (isResident) {
        updateResidentRouteInUrl(route);
    }

    let mounter = MODULE_MOUNTERS[route];

    if (typeof mounter !== "function") {
        console.warn(
            `Module not found for route: ${route}`
        );

        route = isResident
            ? "resident"
            : "dashboard";

        mounter = MODULE_MOUNTERS[route];
    }

    updatePageTitle(route);

    routeGeneration++;

    const currentGeneration = routeGeneration;

    activeCleanup?.();
    activeCleanup = null;

    document
        .querySelectorAll(".nav-item[data-route]")
        .forEach(item => {
            item.classList.toggle(
                "active",
                item.dataset.route === route
            );
        });

    if (isResident) {
        updateResidentBottomNavigation(route);
    }

    try {
        const cleanup = await mounter(content);

        if (currentGeneration !== routeGeneration) {
            if (typeof cleanup === "function") {
                cleanup();
            }

            return;
        }

        activeCleanup =
            typeof cleanup === "function"
                ? cleanup
                : null;

        appStore.setState({
            currentRoute: route
        });

    } catch (error) {
        console.error(
            `Cannot mount module: ${route}`,
            error
        );

        if (currentGeneration !== routeGeneration) {
            return;
        }

        content.innerHTML = `
            <div class="card">
                <div class="empty-state">
                    <h3>ไม่สามารถเปิดหน้านี้ได้</h3>

                    <p>
                        เกิดข้อผิดพลาดในการโหลดข้อมูล
                        กรุณาลองใหม่อีกครั้ง
                    </p>

                    <button
                        type="button"
                        class="btn btn-primary"
                        id="retryModuleButton"
                    >
                        ลองอีกครั้ง
                    </button>
                </div>
            </div>
        `;

        content
            .querySelector("#retryModuleButton")
            ?.addEventListener("click", () => {
                mountRoute(route);
            });
    }
}

// -------------------------------------
// API Status
// -------------------------------------

async function checkApiStatus() {
    const dot = document.getElementById("apiStatusDot");
    const label = document.getElementById("apiStatusLabel");

    if (!dot || !label) return;

    try {
        // ตรวจสอบสถานะ API เท่านั้น
        // ไม่ถือเป็นกิจกรรมผู้ใช้ และไม่ต่ออายุ Session
        const response = await fetch(
            `${API_BASE_URL}/customers`,
            {
                method: "GET"
            }
        );

        if (
            response.ok ||
            response.status === 401 ||
            response.status === 403 ||
            response.status === 404
        ) {
            dot.classList.add("online");
            dot.classList.remove("offline");

            label.textContent = "API Connected";

        } else {
            throw new Error(
                "API responded with an error"
            );
        }

    } catch (error) {
        dot.classList.add("offline");
        dot.classList.remove("online");

        label.textContent = "API Offline";

        console.warn(
            "API connection error:",
            error
        );
    }
}


// -------------------------------------
// Startup Splash Screen
// -------------------------------------

let startupScreen = null;

function showStartupScreen() {
    if (startupScreen?.isConnected) return;

    const style = document.createElement("style");

    style.id = "startup-screen-style";
    style.textContent = `
        #startupScreen {
            position: fixed;
            inset: 0;
            z-index: 100000;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            min-height: 100dvh;
            padding: 24px;
            background:
                radial-gradient(
                    circle at 50% 35%,
                    #ffffff 0%,
                    #f4f7ff 55%,
                    #e9efff 100%
                );
            font-family: inherit;
            opacity: 1;
            transition: opacity .3s ease;
        }

        #startupScreen.fade-out {
            opacity: 0;
            pointer-events: none;
        }

        .startup-content {
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
        }

        .startup-logo {
            width: 82px;
            height: 82px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 25px;
            background: linear-gradient(145deg, #2563eb, #1d4ed8);
            color: white;
            font-size: 43px;
            box-shadow: 0 12px 30px rgba(37, 99, 235, .2);
            margin-bottom: 22px;
        }

        .startup-title {
            margin: 0;
            color: #172b55;
            font-size: 27px;
            font-weight: 800;
            letter-spacing: .3px;
        }

        .startup-subtitle {
            margin-top: 7px;
            color: #64748b;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 2px;
        }

        .startup-loader {
            width: 30px;
            height: 30px;
            margin-top: 38px;
            border: 3px solid #dbeafe;
            border-top-color: #2563eb;
            border-radius: 50%;
            animation: startupSpin .8s linear infinite;
        }

        .startup-message {
            margin-top: 13px;
            color: #64748b;
            font-size: 13px;
        }

        @keyframes startupSpin {
            to { transform: rotate(360deg); }
        }
    `;

    document.head.appendChild(style);

    startupScreen = document.createElement("div");
    startupScreen.id = "startupScreen";

    startupScreen.innerHTML = `
        <div class="startup-content">
            <div class="startup-logo">💧</div>

            <h1 class="startup-title">
                ประปาหมู่บ้านโสกเดื่อ
            </h1>

            <div class="startup-subtitle">
                WATER BILLING MANAGEMENT SYSTEM
            </div>

            <div class="startup-loader"></div>

            <div class="startup-message">
                กำลังเตรียมระบบ...
            </div>
        </div>
    `;

    document.body.appendChild(startupScreen);
}

function hideStartupScreen() {
    if (!startupScreen?.isConnected) return;

    const screen = startupScreen;

    screen.classList.add("fade-out");

    window.setTimeout(() => {
        screen.remove();

        document.getElementById(
            "startup-screen-style"
        )?.remove();

        if (startupScreen === screen) {
            startupScreen = null;
        }
    }, 300);
}

// -------------------------------------
// Start Application
// -------------------------------------

export async function startApp() {

    // แสดง Splash Screen ก่อนเริ่มตรวจสอบระบบ
    showStartupScreen();

    try {
        // เริ่มต้น LIFF
        try {
            await initializeLiff();

            console.info("[LIFF] Initialization completed");
            console.info("[LIFF] Current URL:", window.location.href);

        } catch (error) {
            console.warn("[LIFF] Initialization failed:", error);
        }

        // ตรวจสอบการกลับมาจาก LINE Registration
        const shouldReturnFromLINE = isReturningFromLINE();

        // ตรวจสอบ Session ที่บันทึกไว้
        const savedUser = getSavedUser();

        if (shouldReturnFromLINE && !savedUser) {
            clearLINERegistrationState();
            showLoginScreen(true);
            hideStartupScreen();
            return;
        }

        // มี Session ให้ตรวจสอบกับ Backend
        if (savedUser) {
            await showAuthenticatedApp();
            hideStartupScreen();
            return;
        }

        // ไม่มี Session ให้ล้างข้อมูล Login เดิม
        clearLoginSession();

        const authPage = getRequestedAuthPage();

        if (authPage === "register") {
            showRegisterScreen(true);
            hideStartupScreen();
            return;
        }

        if (authPage === "forgot-password") {
            showForgotPasswordScreen();
            hideStartupScreen();
            return;
        }

        // แสดงหน้า Login
        showLoginScreen();
        hideStartupScreen();

    } catch (error) {
        console.error("[APP] Startup failed:", error);

        hideStartupScreen();

        showLoginScreen();
    }
}

// -------------------------------------
// Navigation
// -------------------------------------

export function navigate(route) {
    if (!getSavedUser()) {
        showLoginScreen();
        return;
    }

    mountRoute(route);
}

// -------------------------------------
// Logout
// -------------------------------------

export async function logout() {
    if (logoutInProgress || handlingSessionExpiry) return;

    logoutInProgress = true;

    try {
        await forceLogout("ผู้ใช้ออกจากระบบ");
    } finally {
        logoutInProgress = false;
    }
}