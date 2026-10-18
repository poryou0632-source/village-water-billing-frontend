// src/js/app.js
// Application entry / router
// Mounts the active module into #content
// and manages cleanup when changing pages.

import { registerNavigate } from "./router.js";

import { initNavigation } from "./ui/navigation.js";

import { appStore } from "./state/store.js";

import { API_BASE_URL } from "../api/config.js";

import { mountDashboardModule }
    from "../modules/dashboard/index.js";

import { mountCustomerModule }
    from "../modules/customer/index.js";

import { mountMeterModule }
    from "../modules/meter/index.js";

import { mountBillingModule }
    from "../modules/billing/index.js";

import { mountCollectionModule }
    from "../modules/collection/index.js";

import { mountAnalyticsModule }
    from "../modules/analytics/index.js";


// =====================================
// Module Mounters
// =====================================

const MODULE_MOUNTERS = {

    dashboard:
        mountDashboardModule,

    customers:
        mountCustomerModule,

    meters:
        mountMeterModule,

    billing:
        mountBillingModule,

    collection:
        mountCollectionModule,

    analytics:
        mountAnalyticsModule

};


// =====================================
// Active Module Cleanup
// =====================================

let activeCleanup = null;


// =====================================
// Mount Route
// =====================================

function mountRoute(route) {

    const content =
        document.getElementById("content");


    // ---------------------------------
    // ตรวจสอบ Content Container
    // ---------------------------------

    if (!content) {

        console.error(
            "App Error: #content not found."
        );

        return;

    }


    // ---------------------------------
    // Cleanup Module ก่อนหน้า
    // ---------------------------------

    if (
        typeof activeCleanup === "function"
    ) {

        try {

            activeCleanup();

        } catch (err) {

            console.error(
                "Module cleanup error:",
                err
            );

        }

        activeCleanup = null;

    }


    // ---------------------------------
    // ล้างหน้าเดิม
    // ---------------------------------

    content.innerHTML = "";


    // ---------------------------------
    // ป้องกัน Route ว่าง
    // ---------------------------------

    const targetRoute =
        route || "dashboard";


    // ---------------------------------
    // หา Module
    // ---------------------------------

    const mounter =
        MODULE_MOUNTERS[targetRoute];


    // ---------------------------------
    // ถ้าไม่พบ Route
    // ให้กลับ Dashboard
    // ---------------------------------

    if (
        typeof mounter !== "function"
    ) {

        console.warn(
            `Unknown route: ${targetRoute}`
        );

        activeCleanup =
            MODULE_MOUNTERS.dashboard(
                content
            ) || null;

        appStore.setState({

            currentRoute:
                "dashboard"

        });

        return;

    }


    // ---------------------------------
    // Mount Module ใหม่
    // ---------------------------------

    try {

        activeCleanup =
            mounter(content) || null;

    } catch (err) {

        console.error(
            `Failed to mount route: ${targetRoute}`,
            err
        );


        // ---------------------------------
        // ถ้า Module Error
        // แสดง Error ใน Content
        // แทนการปล่อยหน้าเก่าค้าง
        // ---------------------------------

        content.innerHTML = `

            <div class="card">

                <div class="card-body">

                    <h3>
                        ไม่สามารถเปิดหน้านี้ได้
                    </h3>

                    <p>
                        เกิดข้อผิดพลาดในการโหลด
                        ${targetRoute}
                    </p>

                    <p>
                        กรุณาเปิด Console
                        เพื่อตรวจสอบรายละเอียด
                    </p>

                </div>

            </div>

        `;

        activeCleanup = null;

    }


    // ---------------------------------
    // Update Current Route
    // ---------------------------------

    appStore.setState({

        currentRoute:
            targetRoute

    });

}


// =====================================
// Register Global Navigation
// =====================================

registerNavigate((route) => {


    // ---------------------------------
    // Update Active Sidebar
    // ---------------------------------

    document
        .querySelectorAll(".nav-item")
        .forEach(item => {

            item.classList.toggle(
                "active",
                item.dataset.route === route
            );

        });


    // ---------------------------------
    // Mount Page
    // ---------------------------------

    mountRoute(route);

});


// =====================================
// API Status
// =====================================

async function checkApiStatus() {

    const dot =
        document.getElementById(
            "apiStatusDot"
        );

    const label =
        document.getElementById(
            "apiStatusLabel"
        );


    // ถ้า element ยังไม่มี
    // ไม่ต้องทำอะไร

    if (!dot || !label) {

        return;

    }


    try {

        const res =
            await fetch(
                `${API_BASE_URL}/customers`,
                {
                    method: "GET"
                }
            );


        if (
            res.ok ||
            res.status === 404
        ) {

            dot.classList.add(
                "online"
            );

            dot.classList.remove(
                "offline"
            );

            label.textContent =
                "API Connected";

        } else {

            throw new Error(
                "API responded with an error"
            );

        }

    } catch (err) {

        console.error(
            "API status check failed:",
            err
        );


        dot.classList.add(
            "offline"
        );

        dot.classList.remove(
            "online"
        );

        label.textContent =
            "API Offline";

    }

}


// =====================================
// Start Application
// =====================================

export function startApp() {


    // ---------------------------------
    // Navigation
    // ---------------------------------

    initNavigation(
        (route) => {

            mountRoute(route);

        }
    );


    // ---------------------------------
    // Default Route
    // ---------------------------------

    document
        .querySelector(
            '.nav-item[data-route="dashboard"]'
        )
        ?.classList.add("active");


    // ---------------------------------
    // Mount Dashboard
    // ---------------------------------

    mountRoute(
        "dashboard"
    );


    // ---------------------------------
    // API Status
    // ---------------------------------

    checkApiStatus();


    // ---------------------------------
    // Refresh API Status
    // ทุก 30 วินาที
    // ---------------------------------

    setInterval(
        checkApiStatus,
        30000
    );

}


// =====================================
// Navigate From Other Modules
// =====================================

export function navigate(route) {


    // ---------------------------------
    // Update Sidebar
    // ---------------------------------

    document
        .querySelectorAll(".nav-item")
        .forEach(item => {

            item.classList.toggle(
                "active",
                item.dataset.route === route
            );

        });


    // ---------------------------------
    // Mount Route
    // ---------------------------------

    mountRoute(route);

}