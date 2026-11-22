
 // src/auth/register.js

import liff from "@line/liff";
import { registerUser } from "../api/authApi.js";

const LIFF_ID = "2012710090-sUeUPluS";

const LINE_REGISTER_FLAG = "svb_register_after_line_login";

export function mountRegister(
    container,
    onBack,
    autoStartLine = true
) {
    let lineIdToken = null;
    let isReady = false;
    let liffInitialized = false;
    let isInitializing = false;
    let isSubmitting = false;
    let isMounted = true;

    // -------------------------------------
    // Render Register Page
    // -------------------------------------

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

                    <button
                        id="lineLoginButton"
                        type="button"
                        disabled
                    >
                        เข้าสู่ระบบด้วย LINE
                    </button>

                    <p id="lineStatus" role="status">
                        กำลังเตรียมเชื่อมต่อ LINE...
                    </p>

                </div>

                <form id="registerForm" hidden>

                    <label for="customerCode">
                        รหัสผู้ใช้น้ำ (CustomerCode)
                    </label>

                    <input
                        id="customerCode"
                        name="CustomerCode"
                        type="text"
                        maxlength="30"
                        placeholder="กรอกรหัสผู้ใช้น้ำ"
                        autocomplete="off"
                        required
                    />

                    <label for="houseNo">
                        บ้านเลขที่
                    </label>

                    <input
                        id="houseNo"
                        name="HouseNo"
                        type="text"
                        maxlength="30"
                        placeholder="กรอกบ้านเลขที่"
                        required
                    />

                    <label for="registerPhone">
                        เบอร์โทรศัพท์
                    </label>

                    <input
                        id="registerPhone"
                        name="Phone"
                        type="tel"
                        maxlength="20"
                        placeholder="กรอกเบอร์โทรศัพท์"
                        autocomplete="tel"
                        required
                    />

                    <label for="registerUsername">
                        ชื่อผู้ใช้
                    </label>

                    <input
                        id="registerUsername"
                        name="Username"
                        type="text"
                        maxlength="50"
                        autocomplete="username"
                        placeholder="ตั้งชื่อผู้ใช้"
                        required
                    />

                    <label for="registerPassword">
                        รหัสผ่าน
                    </label>

                    <input
                        id="registerPassword"
                        name="Password"
                        type="password"
                        minlength="8"
                        autocomplete="new-password"
                        placeholder="ตั้งรหัสผ่านอย่างน้อย 8 ตัว"
                        required
                    />

                    <p
                        id="registerError"
                        class="login-error"
                        role="alert"
                        hidden
                    ></p>

                    <button
                        id="registerSubmit"
                        type="submit"
                    >
                        ส่งคำขอสมัครสมาชิก
                    </button>

                </form>

                <p
                    id="registerSuccess"
                    role="status"
                    hidden
                >
                    ส่งคำขอสมัครสมาชิกเรียบร้อยแล้ว
                    กรุณารอผู้ดูแลระบบตรวจสอบและอนุมัติ
                </p>

                <button
                    id="backToLogin"
                    type="button"
                >
                    กลับไปหน้าเข้าสู่ระบบ
                </button>

            </div>
        </section>
    `;


    // -------------------------------------
    // DOM Elements
    // -------------------------------------

    const lineLoginButton =
        container.querySelector("#lineLoginButton");

    const lineStatus =
        container.querySelector("#lineStatus");

    const lineConnectSection =
        container.querySelector("#lineConnectSection");

    const form =
        container.querySelector("#registerForm");

    const errorBox =
        container.querySelector("#registerError");

    const successBox =
        container.querySelector("#registerSuccess");

    const submitButton =
        container.querySelector("#registerSubmit");

    const backButton =
        container.querySelector("#backToLogin");


    // -------------------------------------
    // Helper Functions
    // -------------------------------------

    function showError(message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
    }


    function clearError() {
        errorBox.textContent = "";
        errorBox.hidden = true;
    }


    function clearRegistrationFlag() {
        try {
            sessionStorage.removeItem(LINE_REGISTER_FLAG);
            localStorage.removeItem(LINE_REGISTER_FLAG);

        } catch (error) {
            console.warn(
                "Cannot clear LINE registration state:",
                error
            );
        }
    }


    function showRegistrationForm(token) {
        if (!isMounted || !token) return;

        lineIdToken = token;
        isReady = true;

        clearError();

        lineConnectSection.hidden = true;
        form.hidden = false;

        // แสดงสถานะว่าพร้อมสมัครสมาชิกแล้ว
        console.log("LINE verification successful");
    }


    // -------------------------------------
    // Initialize LINE LIFF
    // -------------------------------------

    async function initializeLINE() {
        if (!isMounted || isInitializing) return;

        isInitializing = true;

        lineLoginButton.disabled = true;

        lineStatus.textContent =
            "กำลังเชื่อมต่อ LINE...";

        try {
            // Initialize LIFF เพียงครั้งเดียว
            if (!liffInitialized) {
                await liff.init({
                    liffId: LIFF_ID,
                    withLoginOnExternalBrowser: true
                });

                if (!isMounted) return;

                liffInitialized = true;
            }

            // ตรวจสอบสถานะ LINE Login
            if (!liff.isLoggedIn()) {
                lineIdToken = null;
                isReady = false;

                lineStatus.textContent =
                    "กรุณากดปุ่มเพื่อเข้าสู่ระบบ LINE";

                lineLoginButton.disabled = false;

                return;
            }

            // ดึง ID Token จากบัญชี LINE
            const token = liff.getIDToken();

            if (!token) {
                throw new Error(
                    "ไม่พบ LINE ID Token กรุณาตรวจสอบการตั้งค่า OpenID Connect ของ LINE Login"
                );
            }

            // ยืนยันตัวตนสำเร็จ
            showRegistrationForm(token);

            clearRegistrationFlag();

            // ลบเฉพาะ URL flag ของระบบ
            // ไม่ลบ OAuth code/state ก่อน LIFF ประมวลผล
            const currentUrl =
                new URL(window.location.href);

            if (
                currentUrl.searchParams.has(
                    "svb_line_register"
                )
            ) {
                currentUrl.searchParams.delete(
                    "svb_line_register"
                );

                window.history.replaceState(
                    {},
                    document.title,
                    currentUrl.pathname +
                    currentUrl.search +
                    currentUrl.hash
                );
            }

        } catch (error) {
            console.error(
                "LINE LIFF Error:",
                error
            );

            if (!isMounted) return;

            lineIdToken = null;
            isReady = false;

            lineStatus.textContent =
                error?.message ||
                "ไม่สามารถเชื่อมต่อ LINE ได้ กรุณาลองใหม่";

            lineLoginButton.disabled = false;

        } finally {
            isInitializing = false;
        }
    }


    // -------------------------------------
    // LINE Login Handler
    // -------------------------------------

    function handleLineLogin() {
        try {
            if (!liffInitialized) {
                lineStatus.textContent =
                    "กรุณารอสักครู่ ระบบกำลังเตรียมเชื่อมต่อ LINE";

                return;
            }

            // หาก Login LINE อยู่แล้ว ไม่ต้อง Login ซ้ำ
            if (liff.isLoggedIn()) {
                initializeLINE();
                return;
            }

            // กำหนด URL สำหรับกลับมายังเว็บไซต์
            const redirectUrl =
                new URL(window.location.href);

            redirectUrl.searchParams.set(
                "svb_line_register",
                "1"
            );

            // บันทึกสถานะก่อนออกไป LINE
            sessionStorage.setItem(
                LINE_REGISTER_FLAG,
                "1"
            );

            localStorage.setItem(
                LINE_REGISTER_FLAG,
                "1"
            );

            lineLoginButton.disabled = true;

            lineStatus.textContent =
                "กำลังพาไปยืนยันตัวตนผ่าน LINE...";

            // เริ่ม LINE Login
            liff.login({
                redirectUri: redirectUrl.toString()
            });

        } catch (error) {
            console.error(
                "LINE Login Error:",
                error
            );

            lineStatus.textContent =
                error?.message ||
                "ไม่สามารถเข้าสู่ระบบ LINE ได้";

            lineLoginButton.disabled = false;
        }
    }


    // -------------------------------------
    // Submit Registration
    // -------------------------------------

    async function handleRegister(event) {
        event.preventDefault();

        if (isSubmitting) return;

        clearError();
        successBox.hidden = true;

        // ตรวจสอบว่า LINE ยืนยันตัวตนแล้วหรือยัง
        if (!isReady || !lineIdToken) {
            showError(
                "กรุณายืนยันตัวตนผ่าน LINE ก่อน"
            );

            return;
        }

        // ตรวจสอบข้อมูลในฟอร์ม
        if (!form.reportValidity()) return;

        isSubmitting = true;

        submitButton.disabled = true;

        submitButton.textContent =
            "กำลังส่งคำขอ...";

        try {
            // ดึง Token ล่าสุดก่อนส่งข้อมูล
            const freshToken = liff.getIDToken();

            if (!freshToken) {
                throw new Error(
                    "ไม่สามารถยืนยันตัวตน LINE ได้ กรุณาเข้าสู่ระบบใหม่"
                );
            }

            lineIdToken = freshToken;

            // เตรียมข้อมูลสมัครสมาชิก
            const data = {
                CustomerCode:
                    form.elements.CustomerCode.value.trim(),

                HouseNo:
                    form.elements.HouseNo.value.trim(),

                Phone:
                    form.elements.Phone.value.trim(),

                Username:
                    form.elements.Username.value.trim(),

                Password:
                    form.elements.Password.value,

                lineIdToken: freshToken
            };

            // ส่งคำขอไปยัง Backend
            await registerUser(data);

            if (!isMounted) return;

            // สมัครสมาชิกสำเร็จ
            form.hidden = true;

            lineConnectSection.hidden = true;

            successBox.hidden = false;

            successBox.textContent =
                "ส่งคำขอสมัครสมาชิกเรียบร้อยแล้ว กรุณารอผู้ดูแลระบบตรวจสอบและอนุมัติ";

            backButton.hidden = true;

        } catch (error) {
            console.error(
                "Registration Error:",
                error
            );

            if (!isMounted) return;

            showError(
                error?.details?.message ||
                error?.response?.data?.message ||
                error?.message ||
                "สมัครสมาชิกไม่สำเร็จ กรุณาลองใหม่"
            );

        } finally {
            isSubmitting = false;

            if (isMounted) {
                submitButton.disabled = false;

                submitButton.textContent =
                    "ส่งคำขอสมัครสมาชิก";
            }
        }
    }


    // -------------------------------------
    // Back to Login
    // -------------------------------------

    function handleBack() {
        clearRegistrationFlag();

        onBack?.();
    }


    // -------------------------------------
    // Event Listeners
    // -------------------------------------

    lineLoginButton.addEventListener(
        "click",
        handleLineLogin
    );

    form.addEventListener(
        "submit",
        handleRegister
    );

    backButton.addEventListener(
        "click",
        handleBack
    );


    // -------------------------------------
    // Start LINE
    // -------------------------------------

    if (autoStartLine) {
        // เริ่มตรวจสอบ LINE อัตโนมัติ
        // ถ้า Login แล้วจะแสดงฟอร์มทันที
        // ถ้ายังไม่ Login จะแสดงปุ่มเชื่อมต่อ
        initializeLINE();

    } else {
        // กรณีไม่ต้องการเริ่ม LIFF อัตโนมัติ
        lineStatus.textContent =
            "กดปุ่มเพื่อเชื่อมต่อบัญชี LINE";

        lineLoginButton.disabled = false;
    }


    // -------------------------------------
    // Cleanup
    // -------------------------------------

    return () => {
        isMounted = false;

        lineLoginButton.removeEventListener(
            "click",
            handleLineLogin
        );

        form.removeEventListener(
            "submit",
            handleRegister
        );

        backButton.removeEventListener(
            "click",
            handleBack
        );
    };
}
