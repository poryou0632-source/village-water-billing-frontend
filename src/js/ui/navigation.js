
 // src/js/ui/navigation.js
// Handles navigation visibility, active route, mobile toggle and route changes.

const ROUTE_TITLES = {
    dashboard: "แดชบอร์ด",
    customers: "จัดการผู้ใช้น้ำ",
    meters: "บันทึกมิเตอร์น้ำ",

    // Staff / Admin
    "meter-requests": "ตรวจคำร้องมิเตอร์",
    verification: "ตรวจสอบความถูกต้องของ OCR",
    "registration-requests": "คำขอสมัครสมาชิก",
    billing: "การออกใบแจ้งหนี้",
    "print-center": "ศูนย์สั่งพิมพ์",
    collection: "รับชำระเงิน",
    analytics: "วิเคราะห์ข้อมูล",

    // Resident
    resident: "ภาพรวมของฉัน",
    "resident-bills": "บิลค่าน้ำและการชำระเงิน",
    "resident-payment": "บิลค่าน้ำและการชำระเงิน",
    "resident-history": "บิลค่าน้ำและการชำระเงิน",
    "resident-usage": "การใช้น้ำ",
    "resident-account": "บัญชีของฉัน"
};

// ========================================
// RESIDENT ROUTES
// ========================================

const RESIDENT_ROUTES = new Set([
    "resident",
    "resident-bills",
    "resident-payment",
    "resident-history",
    "resident-usage",
    "resident-account"
]);

// ========================================
// INITIALIZE NAVIGATION
// ========================================

export function initNavigation(onRouteChange, user = null) {

    const navItems = document.querySelectorAll(".nav-item");

    const sidebar = document.getElementById("sidebar");

    const hamburger = document.getElementById("hamburgerBtn");

    const pageTitle = document.getElementById("pageTitle");

    const content = document.getElementById("content");

    const role = user?.Role;

    // ========================================
    // แสดงเมนูตาม Role
    // ========================================

    navItems.forEach((item) => {

        const route = item.dataset.route;

        const isResidentRoute = RESIDENT_ROUTES.has(route);

        const requiredRole = item.dataset.role;

        if (role === "Resident") {

            // ลูกบ้านเห็นเฉพาะเมนู Resident
            item.hidden = !isResidentRoute;

        } else {

            // Admin และเจ้าหน้าที่ไม่เห็นเมนู Resident
            item.hidden = isResidentRoute;

            // ตรวจสอบ Role ที่กำหนดใน HTML
            if (requiredRole && requiredRole !== role) {
                item.hidden = true;
            }
        }
    });

    // ========================================
    // เปลี่ยนเมนูที่ Active
    // ========================================

    function setActiveRoute(route) {

        navItems.forEach((item) => {

            item.classList.toggle(
                "active",
                item.dataset.route === route
            );
        });

        if (pageTitle) {

            pageTitle.textContent =
                ROUTE_TITLES[route] || "ภาพรวม";
        }

        content?.focus();
    }

    // ========================================
    // Event: คลิกเมนู Sidebar
    // ========================================

    navItems.forEach((item) => {

        item.addEventListener("click", () => {

            if (item.hidden) return;

            const route = item.dataset.route;

            if (!route) return;

            // ป้องกัน Resident เข้าหน้าเจ้าหน้าที่
            if (
                role === "Resident" &&
                !RESIDENT_ROUTES.has(route)
            ) {
                return;
            }

            // ป้องกัน Role อื่นเข้าหน้า Resident
            if (
                role !== "Resident" &&
                RESIDENT_ROUTES.has(route)
            ) {
                return;
            }

            setActiveRoute(route);

            // ปิด Sidebar หลังเลือกเมนูบนมือถือ
            sidebar?.classList.remove("open");

            // ส่ง Route ไปยัง App Router
            onRouteChange?.(route);
        });
    });

    // ========================================
    // Event: เปิด / ปิด Sidebar บนมือถือ
    // ========================================

    hamburger?.addEventListener("click", () => {

        sidebar?.classList.toggle("open");
    });

    // ========================================
    // Return Navigation Methods
    // ========================================

    return {
        setActiveRoute
    };
}

// ========================================
// GET ROUTE TITLE
// ========================================

export function getRouteTitle(route) {

    return ROUTE_TITLES[route] || "ภาพรวม";
}
