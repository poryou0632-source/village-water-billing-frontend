
// src/auth/register.js

import liff from "@line/liff";
import { registerUser } from "../api/authApi.js";

const LIFF_ID = "2012710090-sUeUPluS";

export function mountRegister(container, onBack) {
    let lineIdToken = null;
    let isReady = false;
    let liffInitialized = false;

    container.innerHTML = `
        <section class="login-page">
            <div class="login-card">
                <div class="login-logo" aria-hidden="true">💧</div>

                <h1>สมัครสมาชิก</h1>
                <h2 class="login-village-name">หมู่บ้านโสกเดื่อ</h2>

                <p class="login-subtitle">
                    สมัครสมาชิกระบบจัดการค่าน้ำประปา
                </p>

                <div id="lineConnectSection">
                    <button id="lineLoginButton" type="button" disabled>
                        เข้าสู่ระบบด้วย LINE
                    </button>

                    <p id="lineStatus" role="status">
                        กำลังเตรียมเชื่อมต่อ LINE...
                    </p>
                </div>

                <form id="registerForm" hidden>
                    <label for="customerCode">รหัสผู้ใช้น้ำ (CustomerCode)</label>
                    <input
                        id="customerCode"
                        name="CustomerCode"
                        type="text"
                        maxlength="20"
                        placeholder="กรอกรหัสผู้ใช้น้ำ"
                        required
                    />

                    <label for="houseNo">บ้านเลขที่</label>
                    <input
                        id="houseNo"
                        name="HouseNo"
                        type="text"
                        maxlength="20"
                        placeholder="กรอกบ้านเลขที่"
                    />

                    <label for="registerPhone">เบอร์โทรศัพท์</label>
                    <input
                        id="registerPhone"
                        name="Phone"
                        type="tel"
                        maxlength="20"
                        placeholder="กรอกเบอร์โทรศัพท์"
                        required
                    />

                    <label for="registerUsername">ชื่อผู้ใช้</label>
                    <input
                        id="registerUsername"
                        name="Username"
                        type="text"
                        maxlength="50"
                        autocomplete="username"
                        placeholder="ตั้งชื่อผู้ใช้"
                        required
                    />

                    <label for="registerPassword">รหัสผ่าน</label>
                    <input
                        id="registerPassword"
                        name="Password"
                        type="password"
                        minlength="8"
                        autocomplete="new-password"
                        placeholder="ตั้งรหัสผ่านอย่างน้อย 8 ตัว"
                        required
                    />

                    <p id="registerError" class="login-error" role="alert" hidden></p>

                    <button id="registerSubmit" type="submit">
                        ส่งคำขอสมัครสมาชิก
                    </button>
                </form>

                <p id="registerSuccess" role="status" hidden>
                    ส่งคำขอสมัครสมาชิกเรียบร้อยแล้ว
                    กรุณารอผู้ดูแลระบบตรวจสอบและอนุมัติ
                </p>

                <button id="backToLogin" type="button">
                    กลับไปหน้าเข้าสู่ระบบ
                </button>
            </div>
        </section>
    `;

    const lineLoginButton = container.querySelector("#lineLoginButton");
    const lineStatus = container.querySelector("#lineStatus");
    const lineConnectSection = container.querySelector("#lineConnectSection");
    const form = container.querySelector("#registerForm");
    const errorBox = container.querySelector("#registerError");
    const successBox = container.querySelector("#registerSuccess");
    const submitButton = container.querySelector("#registerSubmit");
    const backButton = container.querySelector("#backToLogin");

    function showError(message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
    }

    // -------------------------------------
    // Initialize LINE LIFF
    // -------------------------------------
    async function initializeLINE() {
    lineLoginButton.disabled = true;
    lineStatus.textContent = "กำลังเชื่อมต่อ LINE...";

    try {
        await liff.init({
            liffId: LIFF_ID,
            withLoginOnExternalBrowser: true
        });

        liffInitialized = true;

        // ตรวจสอบสถานะ LINE หลังจาก LIFF เริ่มทำงาน
        if (!liff.isLoggedIn()) {
            lineStatus.textContent =
                "กรุณากดปุ่มเพื่อเข้าสู่ระบบ LINE";

            lineLoginButton.disabled = false;
            return;
        }

        // รับ ID Token จาก LINE
        lineIdToken = liff.getIDToken();

        if (!lineIdToken) {
            throw new Error(
                "ไม่พบ LINE ID Token กรุณาเข้าสู่ระบบ LINE ใหม่"
            );
        }

        isReady = true;

        // ล้าง URL Flag หลังกลับจาก LINE
        const currentUrl = new URL(window.location.href);

        if (currentUrl.searchParams.has("svb_line_register")) {
            currentUrl.searchParams.delete("svb_line_register");

            window.history.replaceState(
                {},
                document.title,
                currentUrl.pathname +
                currentUrl.search +
                currentUrl.hash
            );
        }

        // แสดงแบบฟอร์มสมัครสมาชิกทันที
        lineConnectSection.hidden = true;
        form.hidden = false;

    } catch (error) {
        console.error("LINE LIFF Error:", error);

        lineStatus.textContent =
            error.message || "ไม่สามารถเชื่อมต่อ LINE ได้";

        lineLoginButton.disabled = false;
    }
}
    // -------------------------------------
    // LINE Login
    // -------------------------------------

    function handleLineLogin() {
        try {
            if (!liffInitialized) {
                lineStatus.textContent =
                    "กรุณารอสักครู่ ระบบกำลังเตรียมเชื่อมต่อ LINE";

                return;
            }

            if (liff.isLoggedIn()) {
                initializeLINE();
                return;
            }

            // สร้าง URL สำหรับกลับมาหน้าสมัครสมาชิก
            const redirectUrl = new URL(window.location.href);

            redirectUrl.searchParams.set(
                "svb_line_register",
                "1"
            );

            // จำสถานะการสมัครสมาชิกไว้ด้วย
            try {
                sessionStorage.setItem(
                    "svb_register_after_line_login",
                    "1"
                );
            } catch (storageError) {
                console.warn(
                    "Cannot save registration session:",
                    storageError
                );
            }

            liff.login({
                redirectUri: redirectUrl.toString()
            });

        } catch (error) {
            console.error("LINE Login Error:", error);

            lineStatus.textContent =
                error.message || "ไม่สามารถเข้าสู่ระบบ LINE ได้";

            lineLoginButton.disabled = false;
        }
    }

    // -------------------------------------
    // Submit Registration
    // -------------------------------------

    async function handleRegister(event) {
        event.preventDefault();

        errorBox.hidden = true;
        successBox.hidden = true;

        if (!isReady || !lineIdToken) {
            showError("กรุณายืนยันตัวตนผ่าน LINE ก่อน");
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "กำลังส่งคำขอ...";

        try {
            // ขอ Token ใหม่ก่อนส่งข้อมูล
            const freshToken = liff.getIDToken();

            if (!freshToken) {
                throw new Error(
                    "ไม่สามารถยืนยันตัวตน LINE ได้ กรุณาเข้าสู่ระบบใหม่"
                );
            }

            const data = {
                CustomerCode: form.elements.CustomerCode.value.trim(),
                HouseNo: form.elements.HouseNo.value.trim(),
                Phone: form.elements.Phone.value.trim(),
                Username: form.elements.Username.value.trim(),
                Password: form.elements.Password.value,
                lineIdToken: freshToken
            };

            await registerUser(data);

            form.hidden = true;
            lineConnectSection.hidden = true;
            successBox.hidden = false;

        } catch (error) {
            console.error("Registration Error:", error);

            showError(
                error?.details?.message ||
                error?.response?.data?.message ||
                error?.message ||
                "สมัครสมาชิกไม่สำเร็จ กรุณาลองใหม่"
            );

        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "ส่งคำขอสมัครสมาชิก";
        }
    }

    // -------------------------------------
    // Back to Login
    // -------------------------------------

    function handleBack() {
        try {
            sessionStorage.removeItem(
                "svb_register_after_line_login"
            );
        } catch (error) {
            console.warn(error);
        }

        onBack?.();
    }

    // -------------------------------------
    // Event Listeners
    // -------------------------------------

    lineLoginButton.addEventListener("click", handleLineLogin);
    form.addEventListener("submit", handleRegister);
    backButton.addEventListener("click", handleBack);

    initializeLINE();

    return () => {
        lineLoginButton.removeEventListener("click", handleLineLogin);
        form.removeEventListener("submit", handleRegister);
        backButton.removeEventListener("click", handleBack);
    };
}
