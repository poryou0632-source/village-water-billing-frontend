
import { registerNavigate } from "./router.js";
import { initNavigation } from "./ui/navigation.js";
import { appStore } from "./state/store.js";
import { API_BASE_URL } from "../api/config.js";

import {
    mountLogin,
    getSavedUser,
    clearLoginSession
} from "../auth/login.js";

import { mountDashboardModule } from "../modules/dashboard/index.js";
import { mountCustomerModule } from "../modules/customer/index.js";
import { mountMeterModule } from "../modules/meter/index.js";
import { mountBillingModule } from "../modules/billing/index.js";
import { mountCollectionModule } from "../modules/collection/index.js";
import { mountAnalyticsModule } from "../modules/analytics/index.js";
import { mountVerificationModule } from "../modules/verification/index.js";

const MODULE_MOUNTERS = {
    dashboard: mountDashboardModule,
    customers: mountCustomerModule,
    meters: mountMeterModule,
    verification: mountVerificationModule,
    billing: mountBillingModule,
    collection: mountCollectionModule,
    analytics: mountAnalyticsModule
};

let activeCleanup = null;
let loginCleanup = null;
let currentUser = null;
let appStarted = false;

function cleanupActive() {
    if (typeof activeCleanup === "function") {
        try {
            activeCleanup();
        } catch (error) {
            console.error("Module cleanup error:", error);
        }
    }

    activeCleanup = null;
}

function showLogin() {
    const content = document.getElementById("content");
    if (!content) return;

    cleanupActive();

    if (typeof loginCleanup === "function") {
        loginCleanup();
        loginCleanup = null;
    }

    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.remove("active");
    });

    const sidebar = document.getElementById("sidebar");
    const topbar = document.querySelector(".topbar");
    const apiStatus = document.getElementById("apiStatus");

    if (sidebar) sidebar.hidden = true;
    if (topbar) topbar.hidden = true;
    if (apiStatus) apiStatus.hidden = true;

    content.innerHTML = "";

    loginCleanup = mountLogin(content, () => {
        currentUser = getSavedUser();
        loginCleanup = null;
        showApplication();
    });
}

function showApplication() {
    const content = document.getElementById("content");
    if (!content) return;

    if (!currentUser) {
        showLogin();
        return;
    }

    if (typeof loginCleanup === "function") {
        loginCleanup();
        loginCleanup = null;
    }

    const sidebar = document.getElementById("sidebar");
    const topbar = document.querySelector(".topbar");
    const apiStatus = document.getElementById("apiStatus");

    if (sidebar) sidebar.hidden = false;
    if (topbar) topbar.hidden = false;
    if (apiStatus) apiStatus.hidden = false;

    const requestedRoute = appStore.getState().currentRoute || "dashboard";
    mountRoute(requestedRoute);
}

function mountRoute(route) {
    const content = document.getElementById("content");
    if (!content) return;

    if (!currentUser) {
        showLogin();
        return;
    }

    cleanupActive();
    content.innerHTML = "";

    const targetRoute = MODULE_MOUNTERS[route] ? route : "dashboard";

    try {
        activeCleanup = MODULE_MOUNTERS[targetRoute](content) || null;
    } catch (error) {
        console.error(`Failed to mount route: ${targetRoute}`, error);

        content.innerHTML = `
            <div class="card">
                <div class="card-body">
                    <h3>ไม่สามารถเปิดหน้านี้ได้</h3>
                    <p>เกิดข้อผิดพลาดในการโหลดหน้า ${targetRoute}</p>
                    <p>กรุณาเปิด Console เพื่อตรวจสอบรายละเอียด</p>
                </div>
            </div>
        `;
    }

    appStore.setState({ currentRoute: targetRoute });
}

registerNavigate(route => {
    if (!currentUser) {
        showLogin();
        return;
    }

    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.toggle("active", item.dataset.route === route);
    });

    mountRoute(route);
});

async function checkApiStatus() {
    const dot = document.getElementById("apiStatusDot");
    const label = document.getElementById("apiStatusLabel");

    if (!dot || !label || !currentUser) return;

    try {
        const response = await fetch(`${API_BASE_URL}/customers`);

        if (response.ok || response.status === 404) {
            dot.classList.add("online");
            dot.classList.remove("offline");
            label.textContent = "เชื่อมต่อระบบแล้ว";
        } else {
            throw new Error("API responded with an error");
        }
    } catch (error) {
        console.error("API status check failed:", error);
        dot.classList.add("offline");
        dot.classList.remove("online");
        label.textContent = "ไม่สามารถเชื่อมต่อระบบได้";
    }
}

export function startApp() {
    if (appStarted) return;
    appStarted = true;

    initNavigation(route => {
        if (!currentUser) {
            showLogin();
            return;
        }

        document.querySelectorAll(".nav-item").forEach(item => {
            item.classList.toggle("active", item.dataset.route === route);
        });

        mountRoute(route);
    });

    currentUser = getSavedUser();

    if (currentUser) {
        showApplication();
    } else {
        showLogin();
    }

    checkApiStatus();
    setInterval(checkApiStatus, 30000);
}

export function navigate(route) {
    if (!currentUser) {
        showLogin();
        return;
    }

    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.toggle("active", item.dataset.route === route);
    });

    mountRoute(route);
}

export function logout() {
    clearLoginSession();
    currentUser = null;
    appStore.setState({ currentRoute: "dashboard" });
    showLogin();
}
