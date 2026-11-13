// src/js/app.js
// Application entry / router. Mounts the active module into #content
// based on sidebar navigation, and pings the API for a live status dot.

import { registerNavigate } from "./router.js";
import { initNavigation } from "./ui/navigation.js";
import { appStore } from "./state/store.js";
import { API_BASE_URL } from "../api/config.js";

import { mountDashboardModule } from "../modules/dashboard/index.js";
import { mountCustomerModule } from "../modules/customer/index.js";
import { mountMeterModule } from "../modules/meter/index.js";
import { mountBillingModule } from "../modules/billing/index.js";
import { mountCollectionModule } from "../modules/collection/index.js";
import { mountAnalyticsModule } from "../modules/analytics/index.js";
import { mountMeterChangeRequestsModule } from "../modules/meterChangeRequests/index.js";

const MODULE_MOUNTERS = {
    dashboard: mountDashboardModule,
    customers: mountCustomerModule,
    meters: mountMeterModule,
    "meter-requests": mountMeterChangeRequestsModule,
    billing: mountBillingModule,
    collection: mountCollectionModule,
    analytics: mountAnalyticsModule
};

let activeCleanup = null;

function mountRoute(route) {
    const content = document.getElementById("content");

    activeCleanup?.();

    const mounter =
        MODULE_MOUNTERS[route] || MODULE_MOUNTERS.dashboard;

    activeCleanup = mounter(content) || null;

    appStore.setState({ currentRoute: route });
}

registerNavigate(route => {
    document
        .querySelectorAll(".nav-item")
        .forEach(item => item.classList.remove("active"));

    document
        .querySelector(`.nav-item[data-route="${route}"]`)
        ?.classList.add("active");

    mountRoute(route);
});

async function checkApiStatus() {
    const dot = document.getElementById("apiStatusDot");
    const label = document.getElementById("apiStatusLabel");

    try {
        const response = await fetch(`${API_BASE_URL}/customers`, {
            method: "GET"
        });

        if (response.ok || response.status === 404) {
            dot.classList.add("online");
            dot.classList.remove("offline");
            label.textContent = "API Connected";
        } else {
            throw new Error("API responded with an error");
        }
    } catch {
        dot.classList.add("offline");
        dot.classList.remove("online");
        label.textContent = "API Offline";
    }
}

export function startApp() {
    initNavigation(route => mountRoute(route));

    document
        .querySelector('.nav-item[data-route="dashboard"]')
        ?.classList.add("active");

    mountRoute("dashboard");
    checkApiStatus();
    setInterval(checkApiStatus, 30000);
}

export function navigate(route) {
    document
        .querySelectorAll(".nav-item")
        .forEach(item => item.classList.remove("active"));

    document
        .querySelector(`.nav-item[data-route="${route}"]`)
        ?.classList.add("active");

    mountRoute(route);
}