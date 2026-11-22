
// src/js/app.js
// Application entry / router / authentication

import { registerNavigate } from "./router.js";
import { initNavigation } from "./ui/navigation.js";
import { appStore } from "./state/store.js";
import { API_BASE_URL } from "../api/config.js";

import { mountRegistrationRequestsModule } from "../modules/registrationRequests/index.js";

import {
    mountLogin,
    getSavedUser,
    clearLoginSession
} from "../auth/login.js";

import { mountRegister } from "../auth/register.js";

import { mountDashboardModule } from "../modules/dashboard/index.js";
import { mountCustomerModule } from "../modules/customer/index.js";
import { mountMeterModule } from "../modules/meter/index.js";
import { mountBillingModule } from "../modules/billing/index.js";
import { mountCollectionModule } from "../modules/collection/index.js";
import { mountAnalyticsModule } from "../modules/analytics/index.js";
import { mountMeterChangeRequestsModule } from "../modules/meterChangeRequests/index.js";


// -------------------------------------
// Module Configuration
// -------------------------------------

const MODULE_MOUNTERS = {
    dashboard: mountDashboardModule,
    customers: mountCustomerModule,
    meters: mountMeterModule,
    "meter-requests": mountMeterChangeRequestsModule,
    "registration-requests": mountRegistrationRequestsModule,
    billing: mountBillingModule,
    collection: mountCollectionModule,
    analytics: mountAnalyticsModule
};


// -------------------------------------
// Application State
// -------------------------------------

let activeCleanup = null;
let loginCleanup = null;
let navigationInitialized = false;
let apiStatusInterval = null;

const content = document.getElementById("content");
const sidebar = document.getElementById("sidebar");
const topbar = document.querySelector(".topbar");
const logoutButton = document.getElementById("logout-btn");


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
    // หยุด Module เดิม
    activeCleanup?.();
    activeCleanup = null;

    // หยุดหน้า Login/Register เดิม
    loginCleanup?.();
    loginCleanup = null;

    sidebar.hidden = true;
    topbar.hidden = true;

    loginCleanup = mountLogin(
        content,

        // ---------------------------------
        // Login สำเร็จ
        // ---------------------------------
        () => {
            loginCleanup?.();
            loginCleanup = null;

            showAuthenticatedApp();
        },

        // ---------------------------------
        // กดปุ่มสมัครสมาชิก / ดำเนินการลงทะเบียน
        // ---------------------------------
        () => {
            // ต้องเปิด Register พร้อมตรวจสอบ LINE อัตโนมัติ
            // หากผู้ใช้กลับมาจาก LINE แล้ว LIFF จะดึง ID Token
            // จากบัญชีที่เข้าสู่ระบบอยู่
            showRegisterScreen(true);
        },

        // true = แสดงหน้าจอยืนยัน LINE สำเร็จ
        // false = แสดงหน้า Login ปกติ
        lineLoginSuccess
    );
}


// -------------------------------------
// Register Screen
// -------------------------------------

function showRegisterScreen(autoStartLine = true) {
    // หยุด Module เดิม
    activeCleanup?.();
    activeCleanup = null;

    // หยุดหน้า Login เดิม
    loginCleanup?.();
    loginCleanup = null;

    sidebar.hidden = true;
    topbar.hidden = true;

    loginCleanup = mountRegister(
        content,

        // ---------------------------------
        // กลับไปหน้า Login
        // ---------------------------------
        () => {
            clearLINERegistrationState();
            showLoginScreen();
        },

        // ---------------------------------
        // เริ่มตรวจสอบ LINE อัตโนมัติ
        // ---------------------------------
        autoStartLine
    );
}


// -------------------------------------
// Authenticated Application
// -------------------------------------

function showAuthenticatedApp() {
    loginCleanup?.();
    loginCleanup = null;

    sidebar.hidden = false;
    topbar.hidden = false;

    // Initialize navigation only once
    if (!navigationInitialized) {
        initNavigation(
            route => mountRoute(route),
            getSavedUser()
        );

        registerNavigate(route => {
            document
                .querySelectorAll(".nav-item[data-route]")
                .forEach(item => item.classList.remove("active"));

            document
                .querySelector(
                    `.nav-item[data-route="${route}"]`
                )
                ?.classList.add("active");

            mountRoute(route);
        });

        navigationInitialized = true;
    }

    // แสดงเมนูตามสิทธิ์ของผู้ใช้ปัจจุบัน
    document
        .querySelectorAll(".nav-item[data-role]")
        .forEach(item => {
            item.hidden =
                item.dataset.role !== getSavedUser()?.Role;
        });

    document
        .querySelectorAll(".nav-item[data-route]")
        .forEach(item => item.classList.remove("active"));

    document
        .querySelector('.nav-item[data-route="dashboard"]')
        ?.classList.add("active");

    mountRoute("dashboard");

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

function mountRoute(route) {
    // ตรวจสอบสิทธิ์ Admin
    if (
        route === "registration-requests" &&
        getSavedUser()?.Role !== "Admin"
    ) {
        route = "dashboard";
    }

    activeCleanup?.();
    activeCleanup = null;

    const mounter =
        MODULE_MOUNTERS[route] ||
        MODULE_MOUNTERS.dashboard;

    activeCleanup = mounter(content) || null;

    appStore.setState({
        currentRoute: route
    });
}


// -------------------------------------
// API Status
// -------------------------------------

async function checkApiStatus() {
    const dot = document.getElementById("apiStatusDot");
    const label = document.getElementById("apiStatusLabel");

    if (!dot || !label) return;

    try {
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

    } catch {
        dot.classList.add("offline");
        dot.classList.remove("online");

        label.textContent = "API Offline";
    }
}


// -------------------------------------
// Start Application
// -------------------------------------

export function startApp() {
    const shouldReturnFromLINE = isReturningFromLINE();

    // ---------------------------------
    // กลับมาจาก LINE เพื่อสมัครสมาชิก
    // ---------------------------------
    if (shouldReturnFromLINE) {
        // ล้าง Flag ป้องกันการเปิดหน้าสำเร็จซ้ำ
        clearLINERegistrationState();

        // แสดงหน้าจอยืนยันตัวตน LINE สำเร็จ
        // ยังไม่เปิดหน้า Register ในขั้นตอนนี้
        showLoginScreen(true);

        return;
    }

    const savedUser = getSavedUser();

    // ---------------------------------
    // มี Session ผู้ใช้งาน
    // ---------------------------------
    if (savedUser) {
        showAuthenticatedApp();
        return;
    }

    // ---------------------------------
    // ไม่มี Session ให้แสดงหน้า Login
    // ---------------------------------
    clearLoginSession();

    showLoginScreen();
}


// -------------------------------------
// Navigation
// -------------------------------------

export function navigate(route) {
    if (!getSavedUser()) {
        showLoginScreen();
        return;
    }

    document
        .querySelectorAll(".nav-item[data-route]")
        .forEach(item => item.classList.remove("active"));

    document
        .querySelector(
            `.nav-item[data-route="${route}"]`
        )
        ?.classList.add("active");

    mountRoute(route);
}


// -------------------------------------
// Logout
// -------------------------------------

export function logout() {
    // ล้าง Session ของผู้ใช้
    clearLoginSession();

    // ล้างสถานะการสมัครสมาชิกผ่าน LINE
    clearLINERegistrationState();

    // หยุด Module ปัจจุบัน
    activeCleanup?.();
    activeCleanup = null;

    // หยุดหน้า Login/Register
    loginCleanup?.();
    loginCleanup = null;

    // หยุดตรวจสอบ API อัตโนมัติ
    if (apiStatusInterval) {
        clearInterval(apiStatusInterval);
        apiStatusInterval = null;
    }

    // กลับไปหน้า Login
    showLoginScreen();
}
