
 // src/auth/login.js

import { loginUser } from "../api/authApi.js";

const TOKEN_KEY = "smart-village-auth-token";
const USER_KEY = "smart-village-auth-user";


// -------------------------------------
// Mount Login Screen
// -------------------------------------

export function mountLogin(
    container,
    onLoginSuccess,
    onRegisterClick,
    lineLoginSuccess = false
) {
    container.innerHTML = `
        <section class="login-page">
            <div class="login-card">

                <div class="login-logo" aria-hidden="true">💧</div>

                <h1>ระบบจัดการค่าน้ำประปา</h1>
                <h2 class="login-village-name">หมู่บ้านโสกเดื่อ</h2>

                ${
                    lineLoginSuccess
                        ? `
                            <div class="line-success-container">

                                <div class="line-success-icon">
                                    <span aria-hidden="true">✓</span>
                                </div>

                                <h2 class="line-success-title">
                                    ยืนยันตัวตนสำเร็จ
                                </h2>

                                <p class="line-success-subtitle">
                                    คุณได้เชื่อมต่อบัญชี LINE เรียบร้อยแล้ว
                                </p>

                                <div class="line-success-info">
                                    <div class="line-success-info-icon">
                                        <span aria-hidden="true">💚</span>
                                    </div>

                                    <div>
                                        <strong>เชื่อมต่อ LINE สำเร็จ</strong>
                                        <p>
                                            พร้อมดำเนินการลงทะเบียนลูกบ้าน
                                        </p>
                                    </div>
                                </div>

                                <p class="line-next-step">
                                    กรุณากดปุ่มด้านล่างเพื่อกรอกข้อมูล
                                    และดำเนินการสมัครใช้งานระบบ
                                </p>

                                <button
                                    id="goRegister"
                                    class="line-register-continue"
                                    type="button"
                                >
                                    ดำเนินการลงทะเบียน
                                </button>

                            </div>
                        `
                        : `
                            <p class="login-subtitle">
                                กรุณาเข้าสู่ระบบเพื่อดำเนินการต่อ
                            </p>

                            <form id="loginForm">

                                <label for="loginUsername">
                                    ชื่อผู้ใช้
                                </label>

                                <input
                                    id="loginUsername"
                                    name="Username"
                                    type="text"
                                    autocomplete="username"
                                    placeholder="กรอกชื่อผู้ใช้"
                                    required
                                />

                                <label for="loginPassword">
                                    รหัสผ่าน
                                </label>

                                <input
                                    id="loginPassword"
                                    name="Password"
                                    type="password"
                                    autocomplete="current-password"
                                    placeholder="กรอกรหัสผ่าน"
                                    required
                                />

                                <p
                                    id="loginError"
                                    class="login-error"
                                    role="alert"
                                    hidden
                                ></p>

                                <button
                                    id="loginSubmit"
                                    type="submit"
                                >
                                    เข้าสู่ระบบ
                                </button>

                            </form>

                            <div class="login-footer">
                                <p>ยังไม่มีบัญชีผู้ใช้งาน?</p>

                                <button
                                    id="goRegister"
                                    type="button"
                                >
                                    สมัครสมาชิกผ่าน LINE
                                </button>
                            </div>
                        `
                }

            </div>
        </section>
    `;


    // -------------------------------------
    // DOM Elements
    // -------------------------------------

    const form = container.querySelector("#loginForm");

    const usernameInput =
        container.querySelector("#loginUsername");

    const passwordInput =
        container.querySelector("#loginPassword");

    const errorBox =
        container.querySelector("#loginError");

    const submitButton =
        container.querySelector("#loginSubmit");

    const registerButton =
        container.querySelector("#goRegister");


    // -------------------------------------
    // Login Handler
    // -------------------------------------

    async function handleSubmit(event) {
        event.preventDefault();

        if (
            !form ||
            !usernameInput ||
            !passwordInput ||
            !submitButton ||
            !errorBox
        ) {
            return;
        }

        errorBox.hidden = true;
        errorBox.textContent = "";

        submitButton.disabled = true;
        submitButton.textContent = "กำลังเข้าสู่ระบบ...";

        try {
            const Username = usernameInput.value.trim();
            const Password = passwordInput.value;

            if (!Username || !Password) {
                throw new Error(
                    "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน"
                );
            }

            const result = await loginUser(
                Username,
                Password
            );

            if (!result?.token || !result?.user) {
                throw new Error(
                    "รูปแบบข้อมูลตอบกลับจากระบบไม่ถูกต้อง"
                );
            }

            // บันทึก Token
            localStorage.setItem(
                TOKEN_KEY,
                result.token
            );

            // บันทึกข้อมูลผู้ใช้
            localStorage.setItem(
                USER_KEY,
                JSON.stringify(result.user)
            );

            // เข้าสู่หน้าหลัก
            onLoginSuccess?.(result.user);

        } catch (error) {
            errorBox.textContent =
                error?.details?.message ||
                error?.message ||
                "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่";

            errorBox.hidden = false;

        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "เข้าสู่ระบบ";
        }
    }


    // -------------------------------------
    // Register Handler
    // -------------------------------------

    function handleRegisterClick() {
        // ไปยังหน้า Register
        // app.js จะเป็นผู้จัดการเปิดหน้า Register
        onRegisterClick?.();
    }


    // -------------------------------------
    // Event Listeners
    // -------------------------------------

    form?.addEventListener(
        "submit",
        handleSubmit
    );

    registerButton?.addEventListener(
        "click",
        handleRegisterClick
    );


    // -------------------------------------
    // Cleanup
    // -------------------------------------

    return () => {
        form?.removeEventListener(
            "submit",
            handleSubmit
        );

        registerButton?.removeEventListener(
            "click",
            handleRegisterClick
        );
    };
}


// -------------------------------------
// Get Saved User
// -------------------------------------

export function getSavedUser() {
    try {
        const token = localStorage.getItem(TOKEN_KEY);

        const userText = localStorage.getItem(USER_KEY);

        if (!token || !userText) {
            return null;
        }

        const user = JSON.parse(userText);

        return user && user.UserID && user.Role
            ? user
            : null;

    } catch (error) {
        console.warn(
            "Cannot read saved user:",
            error
        );

        return null;
    }
}


// -------------------------------------
// Clear Login Session
// -------------------------------------

export function clearLoginSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}
