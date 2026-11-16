// src/js/router.js

let navigateHandler = null;
let navigationState = null;

// ลงทะเบียนฟังก์ชันเปลี่ยนหน้า
export function registerNavigate(handler) {
    navigateHandler = handler;
}

// เปลี่ยนหน้า พร้อมส่งข้อมูลไปยังหน้าปลายทาง
export function navigate(route, state = null) {

    navigationState = state;

    if (typeof navigateHandler === "function") {
        navigateHandler(route);
    }

}

// ดึงข้อมูลที่ส่งมาจาก navigate()
export function getNavigationState() {

    const state = navigationState;

    // อ่านครั้งเดียวแล้วล้าง
    navigationState = null;

    return state;

}