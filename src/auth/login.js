// src/auth/login.js

import {
    liff,
    initializeLiff
} from "./lineLiff.js";

import {
    loginUser,
    lineLoginUser
} from "../api/authApi.js";

const TOKEN_KEY = "smart-village-auth-token";
const USER_KEY = "smart-village-auth-user";

// -------------------------------------
// Save Login Session
// -------------------------------------

function saveLoginSession(result) {
    if (!result?.token || !result?.user) {
        throw new Error(
            "รูปแบบข้อมูลตอบกลับจากระบบไม่ถูกต้อง"
        );
    }

    if (!result.user.UserID || !result.user.Role) {
        throw new Error(
            "ข้อมูลบัญชีผู้ใช้ไม่ครบถ้วน"
        );
    }

    localStorage.setItem(
        TOKEN_KEY,
        result.token
    );

    localStorage.setItem(
        USER_KEY,
        JSON.stringify(result.user)
    );
}

// -------------------------------------
// Get API Error Message
// -------------------------------------

function getErrorMessage(error, fallback) {
    return (
        error?.details?.message ||
        error?.response?.data?.message ||
        error?.message ||
        fallback
    );
}

// -------------------------------------
// Mount Login Screen
// -------------------------------------

export function mountLogin(
    container,
    onLoginSuccess,
    onRegisterClick,
    lineLoginSuccess = false,
    onForgotPasswordClick
) {
    if (!container) {
        console.error("Login container not found");
        return () => {};
    }

    container.innerHTML = `
        <section class="login-page">
            <div class="login-card">

                <div class="login-logo" aria-hidden="true">
                    💧
                </div>

                <h1>ระบบจัดการค่าน้ำประปา</h1>

                <h2 class="login-village-name">
                    หมู่บ้านโสกเดื่อ
                </h2>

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
                                        <strong>
                                            เชื่อมต่อ LINE สำเร็จ
                                        </strong>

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

                                <div class="password-wrapper">

                                    <input
                                        id="loginPassword"
                                        name="Password"
                                        type="password"
                                        autocomplete="current-password"
                                        placeholder="กรอกรหัสผ่าน"
                                        required
                                    />

                                    <button
                                        type="button"
                                        class="toggle-password"
                                        id="toggleLoginPassword"
                                        aria-label="แสดงรหัสผ่าน"
                                        aria-pressed="false"
                                    >
                                        <span aria-hidden="true">👁</span>
                                    </button>

                                </div>

                                <div class="forgot-password-container">
                                    <button
                                        id="forgotPasswordButton"
                                        class="forgot-password-link"
                                        type="button"
                                    >
                                        ลืมรหัสผ่าน?
                                    </button>
                                </div>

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

                            <div class="login-divider">
                                <span>หรือ</span>
                            </div>

                            <button
                                id="lineLoginButton"
                                class="line-login-button"
                                type="button"
                            >
                                <span aria-hidden="true">LINE</span>
                                เข้าสู่ระบบด้วย LINE
                            </button>

                            <div class="login-footer">

                                <p class="login-register-question">
                                    ยังไม่มีบัญชีผู้ใช้งาน?
                                </p>

                                <button
                                    id="goRegister"
                                    class="login-register-link"
                                    type="button"
                                >
                                    สมัครสมาชิกผ่าน LINE
                                    <span aria-hidden="true">→</span>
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

    const form =
        container.querySelector("#loginForm");

    const usernameInput =
        container.querySelector("#loginUsername");

    const passwordInput =
        container.querySelector("#loginPassword");

    const errorBox =
        container.querySelector("#loginError");

    const submitButton =
        container.querySelector("#loginSubmit");

    const lineLoginButton =
        container.querySelector("#lineLoginButton");

    const registerButton =
        container.querySelector("#goRegister");

    const togglePasswordButton =
        container.querySelector("#toggleLoginPassword");

    const forgotPasswordButton =
        container.querySelector("#forgotPasswordButton");

    // -------------------------------------
    // Toggle Password Visibility
    // -------------------------------------

    function handleTogglePassword() {
        if (!passwordInput || !togglePasswordButton) return;

        const isPasswordHidden =
            passwordInput.type === "password";

        passwordInput.type =
            isPasswordHidden ? "text" : "password";

        togglePasswordButton.innerHTML =
            isPasswordHidden
                ? '<span aria-hidden="true">🙈</span>'
                : '<span aria-hidden="true">👁</span>';

        togglePasswordButton.setAttribute(
            "aria-label",
            isPasswordHidden
                ? "ซ่อนรหัสผ่าน"
                : "แสดงรหัสผ่าน"
        );

        togglePasswordButton.setAttribute(
            "aria-pressed",
            String(isPasswordHidden)
        );
    }

    // -------------------------------------
    // Error Handler
    // -------------------------------------

    function showError(message) {
        if (!errorBox) return;

        errorBox.textContent = message;
        errorBox.hidden = false;
    }

    function clearError() {
        if (!errorBox) return;

        errorBox.textContent = "";
        errorBox.hidden = true;
    }

    // -------------------------------------
    // Login Handler: Username / Password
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

        clearError();

        submitButton.disabled = true;
        submitButton.textContent =
            "กำลังเข้าสู่ระบบ...";

        try {
            const Username =
                usernameInput.value.trim();

            const Password =
                passwordInput.value;

            if (!Username || !Password) {
                throw new Error(
                    "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน"
                );
            }

            const result = await loginUser(
                Username,
                Password
            );

            saveLoginSession(result);

            onLoginSuccess?.(result.user);

        } catch (error) {
            console.error(
                "Username / Password Login Error:",
                error
            );

            showError(
                getErrorMessage(
                    error,
                    "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่"
                )
            );

        } finally {
            if (submitButton.isConnected) {
                submitButton.disabled = false;
                submitButton.textContent =
                    "เข้าสู่ระบบ";
            }
        }
    }

    // -------------------------------------
    // Login Handler: LINE
    // -------------------------------------

    async function handleLineLogin() {
        if (!lineLoginButton) return;

        clearError();

        lineLoginButton.disabled = true;
        lineLoginButton.textContent =
            "กำลังเชื่อมต่อ LINE...";

        try {
            await initializeLiff();

            if (!liff.isLoggedIn()) {
                liff.login({
                    redirectUri: window.location.href
                });

                return;
            }

            const lineIdToken = liff.getIDToken();

            if (!lineIdToken) {
                throw new Error(
                    "ไม่พบ LINE ID Token กรุณาเข้าสู่ระบบ LINE ใหม่"
                );
            }

            const payload = JSON.parse(
                atob(
                    lineIdToken.split(".")[1]
                        .replace(/-/g, "+")
                        .replace(/_/g, "/")
                )
            );

            const now = Math.floor(Date.now() / 1000);

            if (!payload.exp || payload.exp <= now + 60) {
                console.warn(
                    "[LINE LOGIN] ID Token expired or near expiry"
                );

                liff.logout();

                liff.login({
                    redirectUri: window.location.href
                });

                return;
            }

            console.info(
                "[LINE LOGIN] Fresh token obtained",
                {
                    tokenHasExpiry: Boolean(payload.exp),
                    tokenValid: payload.exp > now
                }
            );

            const result = await lineLoginUser(lineIdToken);

            saveLoginSession(result);

            onLoginSuccess?.(result.user);

        } catch (error) {
            console.error("LINE Login Error:", error);

            showError(
                getErrorMessage(
                    error,
                    "เข้าสู่ระบบด้วย LINE ไม่สำเร็จ กรุณาลองใหม่"
                )
            );

        } finally {
            if (lineLoginButton.isConnected) {
                lineLoginButton.disabled = false;

                lineLoginButton.innerHTML = `
                    <span aria-hidden="true">LINE</span>
                    เข้าสู่ระบบด้วย LINE
                `;
            }
        }
    }

    // -------------------------------------
    // Register Handler
    // -------------------------------------

    function handleRegisterClick() {
        onRegisterClick?.();
    }

    // -------------------------------------
    // Forgot Password Handler
    // -------------------------------------

    function handleForgotPasswordClick() {
        onForgotPasswordClick?.();
    }

    // -------------------------------------
    // Event Listeners
    // -------------------------------------

    form?.addEventListener(
        "submit",
        handleSubmit
    );

    togglePasswordButton?.addEventListener(
        "click",
        handleTogglePassword
    );

    forgotPasswordButton?.addEventListener(
        "click",
        handleForgotPasswordClick
    );

    lineLoginButton?.addEventListener(
        "click",
        handleLineLogin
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

        togglePasswordButton?.removeEventListener(
            "click",
            handleTogglePassword
        );

        forgotPasswordButton?.removeEventListener(
            "click",
            handleForgotPasswordClick
        );

        lineLoginButton?.removeEventListener(
            "click",
            handleLineLogin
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
        const token =
            localStorage.getItem(TOKEN_KEY);

        const userText =
            localStorage.getItem(USER_KEY);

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