// src/js/ui/navigation.js
// Handles sidebar nav highlighting, mobile toggle, and route change events.

const ROUTE_TITLES = {
    dashboard: "แดชบอร์ด",
    customers: "จัดการผู้ใช้น้ำ",
    meters: "บันทึกมิเตอร์น้ำ",
    "meter-requests": "ตรวจคำร้องมิเตอร์",
    "registration-requests": "คำขอสมัครสมาชิก",
    billing: "การออกใบแจ้งหนี้",
    collection: "รับชำระเงิน",
    analytics: "วิเคราะห์ข้อมูล"
};

export function initNavigation(onRouteChange, user = null) {
    const navItems = document.querySelectorAll(".nav-item");
    const sidebar = document.getElementById("sidebar");
    const hamburger = document.getElementById("hamburgerBtn");
    const pageTitle = document.getElementById("pageTitle");
    const content = document.getElementById("content");

    // แสดงเมนูตาม Role
    navItems.forEach(item => {
        const requiredRole = item.dataset.role;

        item.hidden = Boolean(
            requiredRole && user?.Role !== requiredRole
        );
    });

    navItems.forEach(item => {
        item.addEventListener("click", () => {
            if (item.hidden) return;

            const route = item.dataset.route;

            setActiveRoute(route);
            sidebar.classList.remove("open");
            onRouteChange(route);
        });
    });

    hamburger?.addEventListener("click", () => {
        sidebar.classList.toggle("open");
    });

    function setActiveRoute(route) {
        navItems.forEach(item => {
            item.classList.toggle(
                "active",
                item.dataset.route === route
            );
        });

        pageTitle.textContent = ROUTE_TITLES[route] || "ภาพรวม";
        content.focus();
    }

    return { setActiveRoute };
}

export function getRouteTitle(route) {
    return ROUTE_TITLES[route] || "ภาพรวม";
}
