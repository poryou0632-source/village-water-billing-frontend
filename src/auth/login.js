
import { loginUser } from "../api/authApi.js";

const TOKEN_KEY = "smart-village-auth-token";
const USER_KEY = "smart-village-auth-user";

export function mountLogin(container, onLoginSuccess) {
    container.innerHTML = `
        <section class="login-page">
            <div class="login-card">
                <div class="login-logo" aria-hidden="true">💧</div>
                <h1>ระบบจัดการค่าน้ำประปา</h1>
                <h2 class="login-village-name">หมู่บ้านโสกเดื่อ</h2>
                <p class="login-subtitle">กรุณาเข้าสู่ระบบเพื่อดำเนินการต่อ</p>

                <form id="loginForm">
                    <label for="loginUsername">ชื่อผู้ใช้</label>
                    <input
                        id="loginUsername"
                        name="Username"
                        type="text"
                        autocomplete="username"
                        placeholder="กรอกชื่อผู้ใช้"
                        required
                    />

                    <label for="loginPassword">รหัสผ่าน</label>
                    <input
                        id="loginPassword"
                        name="Password"
                        type="password"
                        autocomplete="current-password"
                        placeholder="กรอกรหัสผ่าน"
                        required
                    />

                    <p id="loginError" class="login-error" role="alert" hidden></p>

                    <button id="loginSubmit" type="submit">
                        เข้าสู่ระบบ
                    </button>
                </form>

                <p class="login-footer">
                    หากยังไม่มีบัญชี กรุณาติดต่อเจ้าหน้าที่ผู้ดูแลระบบ
                </p>
            </div>
        </section>
    `;

    const form = container.querySelector("#loginForm");
    const usernameInput = container.querySelector("#loginUsername");
    const passwordInput = container.querySelector("#loginPassword");
    const errorBox = container.querySelector("#loginError");
    const submitButton = container.querySelector("#loginSubmit");

    async function handleSubmit(event) {
        event.preventDefault();

        errorBox.hidden = true;
        errorBox.textContent = "";
        submitButton.disabled = true;
        submitButton.textContent = "กำลังเข้าสู่ระบบ...";

        try {
            const Username = usernameInput.value.trim();
            const Password = passwordInput.value;

            const result = await loginUser(Username, Password);

            if (!result?.token || !result?.user) {
                throw new Error("รูปแบบข้อมูลตอบกลับจากระบบไม่ถูกต้อง");
            }

            // เก็บ Token และข้อมูลผู้ใช้หลัง Login สำเร็จเท่านั้น
            localStorage.setItem(TOKEN_KEY, result.token);
            localStorage.setItem(USER_KEY, JSON.stringify(result.user));

            onLoginSuccess(result.user);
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

    form.addEventListener("submit", handleSubmit);

    return () => {
        form.removeEventListener("submit", handleSubmit);
    };
}

export function getSavedUser() {
    try {
        const token = localStorage.getItem(TOKEN_KEY);
        const userText = localStorage.getItem(USER_KEY);

        if (!token || !userText) return null;

        const user = JSON.parse(userText);
        return user && user.UserID && user.Role ? user : null;
    } catch {
        return null;
    }
}

export function clearLoginSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}
