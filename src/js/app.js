
 // src/js/app.js
// Application entry / router / authentication

import { registerNavigate } from "./router.js";
import { initNavigation } from "./ui/navigation.js";
import { appStore } from "./state/store.js";
import { API_BASE_URL } from "../api/config.js";

import {
    mountLogin,
    getSavedUser,
    clearLoginSession
} from "../auth/login.js";

import { mountRegister } from "../auth/register.js";

// -------------------------------------
// Modules
// -------------------------------------

import { mountDashboardModule } from "../modules/dashboard/index.js";
import { mountCustomerModule } from "../modules/customer/index.js";
import { mountMeterModule } from "../modules/meter/index.js";
import { mountBillingModule } from "../modules/billing/index.js";
import { mountCollectionModule } from "../modules/collection/index.js";
import { mountAnalyticsModule } from "../modules/analytics/index.js";
import { mountMeterChangeRequestsModule } from "../modules/meterChangeRequests/index.js";
import { mountRegistrationRequestsModule } from "../modules/registrationRequests/index.js";

// Resident Modules
import { mountResidentModule } from "../modules/resident/index.js";
import { mountResidentBillsModule } from "../modules/resident/residentBills.js";
import { mountResidentPaymentModule } from "../modules/resident/residentPayment.js";


// -------------------------------------
// Module Configuration
// -------------------------------------

const MODULE_MOUNTERS = {
    // Staff / Admin
    dashboard: mountDashboardModule,
    customers: mountCustomerModule,
    meters: mountMeterModule,
    "meter-requests": mountMeterChangeRequestsModule,
    "registration-requests": mountRegistrationRequestsModule,
    billing: mountBillingModule,
    collection: mountCollectionModule,
    analytics: mountAnalyticsModule,

    // Resident
    resident: mountResidentModule,
    "resident-bills": mountResidentBillsModule,
    "resident-payment": mountResidentPaymentModule
};

// -------------------------------------
// Role Configuration
// -------------------------------------
const RESIDENT_ROUTES = [
    "resident",
    "resident-bills",
    "resident-usage",
    "resident-account"
];
// -------------------------------------
// Application State
// -------------------------------------

let activeCleanup = null;
let loginCleanup = null;

let navigationInitialized = false;
let apiStatusInterval = null;

// ป้องกันการ Mount Module ซ้อนกัน
let routeGeneration = 0;

const content = document.getElementById("content");
const sidebar = document.getElementById("sidebar");
const topbar = document.querySelector(".topbar");
const logoutButton = document.getElementById("logout-btn");
const residentBottomNav = document.getElementById(
    "residentBottomNav"
);

// -------------------------------------
// Resident Bottom Navigation
// -------------------------------------

let residentNavigationInitialized = false;

function initResidentBottomNavigation() {
    if (!residentBottomNav || residentNavigationInitialized) {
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
// Authentication Page URL
// -------------------------------------

function setAuthPage(page) {
    const url = new URL(window.location.href);

    url.searchParams.set("page", page);

    // เปลี่ยน URL โดยไม่ Reload หน้าเว็บ
    window.history.replaceState(
        {},
        document.title,
        url.pathname + url.search + url.hash
    );
}


function getRequestedAuthPage() {
    const url = new URL(window.location.href);
    const page = url.searchParams.get("page");

    return page === "login" || page === "register"
        ? page
        : null;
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

    // ยกเลิกการ Mount ที่กำลังทำงาน
    routeGeneration++;

    // หยุด Module เดิม
    activeCleanup?.();
    activeCleanup = null;

    // หยุดหน้า Login/Register เดิม
    loginCleanup?.();
    loginCleanup = null;

    if (sidebar) sidebar.hidden = true;
    if (topbar) topbar.hidden = true;

    loginCleanup = mountLogin(
        content,

        // Login สำเร็จ
        () => {
            loginCleanup?.();
            loginCleanup = null;

            showAuthenticatedApp();
        },

        // สมัครสมาชิก
        () => {
            setAuthPage("register");
            showRegisterScreen(true);
        },

        lineLoginSuccess
    );
}


// -------------------------------------
// Register Screen
// -------------------------------------

function showRegisterScreen(autoStartLine = true) {

    // ยกเลิกการ Mount ที่กำลังทำงาน
    routeGeneration++;

    // หยุด Module เดิม
    activeCleanup?.();
    activeCleanup = null;

    // หยุดหน้า Login เดิม
    loginCleanup?.();
    loginCleanup = null;

    if (sidebar) sidebar.hidden = true;
    if (topbar) topbar.hidden = true;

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
// Navigation Menu Visibility
// -------------------------------------

function updateNavigationVisibility(role) {

    document
        .querySelectorAll(".nav-item[data-route]")
        .forEach(item => {

            const route = item.dataset.route;
            const requiredRole = item.dataset.role;

            if (role === "Resident") {

                // Resident เห็นเฉพาะเมนู Resident
                item.hidden =
                    !RESIDENT_ROUTES.includes(route) ||
                    requiredRole !== "Resident";

            } else if (requiredRole) {

                // เมนูที่กำหนด Role
                item.hidden = requiredRole !== role;

            } else {

                // เมนูทั่วไปของระบบเดิม
                item.hidden = false;
            }

            item.classList.remove("active");
        });
}


// -------------------------------------
// Authenticated Application
// -------------------------------------
function showAuthenticatedApp() {
    loginCleanup?.();
    loginCleanup = null;

    const user = getSavedUser();
    const role = user?.Role;
    const isResident = role === "Resident";

    if (sidebar) {
        sidebar.hidden = isResident;
    }

    if (topbar) {
        topbar.hidden = false;
    }

    if (residentBottomNav) {
        residentBottomNav.hidden = !isResident;
    }

    // Initialize navigation only once
    if (!navigationInitialized) {
        initNavigation(
            route => mountRoute(route),
            user
        );

        registerNavigate(route => {
            mountRoute(route);
        });

        navigationInitialized = true;
    }

    // แสดงเมนูตาม Role
    updateNavigationVisibility(role);

    // เตรียม Bottom Navigation สำหรับลูกบ้าน
    if (isResident) {
        initResidentBottomNavigation();
    }

    // กำหนดหน้าแรกตาม Role
    const homeRoute = isResident
        ? "resident"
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

    // ---------------------------------
    // Check Login
    // ---------------------------------

    if (!user) {
        showLoginScreen();
        return;
    }

    // ---------------------------------
    // Resident Permission
    // ---------------------------------

    if (role === "Resident") {

        // Resident เข้าได้เฉพาะ 4 หน้า
        if (!RESIDENT_ROUTES.includes(route)) {
            route = "resident";
        }

    } else {

        // Role อื่นห้ามเข้าทุกหน้า Resident
        if (RESIDENT_ROUTES.includes(route)) {
            route = "dashboard";
        }
    }

    // ---------------------------------
    // Admin Permission
    // ---------------------------------

    if (
        route === "registration-requests" &&
        role !== "Admin"
    ) {
        route = "dashboard";
    }

    // ---------------------------------
    // Check Module
    // ---------------------------------

    const mounter = MODULE_MOUNTERS[route];

    if (typeof mounter !== "function") {
        console.warn(
            `Module not found for route: ${route}`
        );

        route = role === "Resident"
            ? "resident"
            : "dashboard";
    }

    // ---------------------------------
    // Stop Previous Module
    // ---------------------------------

    routeGeneration++;

    const currentGeneration = routeGeneration;

    activeCleanup?.();
    activeCleanup = null;

    // ---------------------------------
    // ---------------------------------
    // Update Active Navigation
    // ---------------------------------

    document
        .querySelectorAll(".nav-item[data-route]")
        .forEach(item => {
            item.classList.toggle(
                "active",
                item.dataset.route === route
            );
        });

    // อัปเดตเมนูด้านล่างของลูกบ้าน
    if (role === "Resident") {
        updateResidentBottomNavigation(route);
    }
    // ---------------------------------
    // Mount Module
    // ---------------------------------

    const selectedMounter =
        MODULE_MOUNTERS[route] ||
        MODULE_MOUNTERS.dashboard;

    try {

        // รองรับทั้ง Module ปกติและ Async Module
        const cleanup = await selectedMounter(content);

        // ถ้าระหว่างโหลดมีการเปลี่ยนหน้าแล้ว
        // ให้ Cleanup Module เก่าทันที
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

        // Update Application State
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
                    <p>เกิดข้อผิดพลาดในการโหลดข้อมูล กรุณาลองใหม่อีกครั้ง</p>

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
// Start Application
// -------------------------------------

export function startApp() {

    // ตรวจสอบการกลับจาก LINE ก่อนอ่าน page parameter
    // เพื่อรักษากระบวนการ LINE Login เดิม
    const shouldReturnFromLINE =
        isReturningFromLINE();

    if (shouldReturnFromLINE) {

        clearLINERegistrationState();

        // คงพฤติกรรมเดิมของระบบหลังกลับจาก LINE
        showLoginScreen(true);

        return;
    }

    const savedUser = getSavedUser();

    // ถ้ามี Session อยู่แล้ว ให้เข้าสู่ระบบตาม Role
    // ไม่บังคับผู้ใช้ที่ Login แล้วกลับไปหน้า Login/Register
    if (savedUser) {

        showAuthenticatedApp();

        return;
    }

    // ไม่มี Session ผู้ใช้งาน
    clearLoginSession();

    // อ่านหน้าที่ต้องการจาก URL
    const requestedPage = getRequestedAuthPage();

    if (requestedPage === "register") {

        showRegisterScreen(true);

        return;
    }

    // ค่าเริ่มต้นและ page=login ให้เปิดหน้า Login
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

    mountRoute(route);
}


// -------------------------------------
// Logout
// -------------------------------------

export function logout() {

    // ยกเลิกการ Mount ที่กำลังทำงาน
    routeGeneration++;

    // ล้าง Session ของผู้ใช้
    clearLoginSession();

    // ล้างสถานะ LINE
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
    setAuthPage("login");
    showLoginScreen();
}
