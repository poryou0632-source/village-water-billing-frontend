// src/modules/meter/workspace/workspaceEvents.js

// ============================================================

// IMPORTS

// ============================================================

import {

    uploadMeterImage,

    createMeterReadingDraft,

    updateMeterReading

} from "../../../api/meterApi.js";

import {

    openModal,

    closeModal

} from "../../../js/ui/modal.js";

import { toast } from "../../../js/ui/toast.js";

// ============================================================

// GLOBAL STATE

// ============================================================

let activeCameraStream = null;

// ============================================================

// AI METER READING EVENTS

// ============================================================

export function bindAIReadingEvents() {

    document

        .querySelectorAll(".ai-reading-btn")

        .forEach(button => {

            button.addEventListener(

                "click",

                () => {

                    const readingId =

                        button.dataset.id || "";

                    const meterId =

                        button.dataset.meterId || "";

                    const readingMonth =

                        button.dataset.month ||

                        "2026-10";

                    console.log(

                        "================================"

                    );

                    console.log(

                        "📌 AI METER BUTTON CLICK"

                    );

                    console.log(

                        "ReadingID:",

                        readingId

                    );

                    console.log(

                        "MeterID:",

                        meterId

                    );

                    console.log(

                        "ReadingMonth:",

                        readingMonth

                    );

                    console.log(

                        "================================"

                    );

                    // =================================================

                    // Validate MeterID

                    // =================================================

                    if (

                        !meterId ||

                        meterId === "undefined" ||

                        meterId === "null"

                    ) {

                        toast.error(

                            "ไม่พบ MeterID ของมิเตอร์นี้"

                        );

                        console.error(

                            "❌ MeterID ไม่ถูกต้อง:",

                            meterId

                        );

                        return;

                    }

                    // =================================================

                    // ยังไม่มี ReadingID

                    //

                    // ตุลาคม 2569:

                    // ยังไม่มี meter_readings

                    // จนกว่าจะเริ่มจดจริง

                    // =================================================

                    if (

                        !readingId ||

                        readingId === "undefined" ||

                        readingId === "null"

                    ) {

                        console.log(

                            "🟡 ยังไม่มี ReadingID"

                        );

                        console.log(

                            "➡️ MeterID:",

                            meterId

                        );

                        console.log(

                            "➡️ ReadingMonth:",

                            readingMonth

                        );

                        openCameraDialog(

                            null,

                            meterId,

                            readingMonth

                        );

                        return;

                    }

                    // =================================================

                    // มี ReadingID อยู่แล้ว

                    // =================================================

                    console.log(

                        "🟢 มี ReadingID แล้ว:",

                        readingId

                    );

                    openCameraDialog(

                        readingId,

                        meterId,

                        readingMonth

                    );

                }

            );

        });
    
// ============================================================
// DEVICE IMAGE UPLOAD - EVENT DELEGATION
// รองรับการ์ดที่ถูก render ใหม่โดยไม่ต้อง bind ซ้ำ
// ============================================================

    if (!document.documentElement.dataset.meterUploadDelegated) {

        document.addEventListener("change", async (event) => {

            const input = event.target;

            if (
                !input ||
                !input.matches(".meter-image-upload-input")
            ) {
                return;
            }

            const file = input.files?.[0];

            if (!file) return;

            const readingId = input.dataset.id || "";
            const meterId = input.dataset.meterId || "";
            const readingMonth =
                input.dataset.month || "2026-10";

            // Reset input เพื่อให้เลือกไฟล์เดิมซ้ำได้
            input.value = "";

            if (!file.type?.startsWith("image/")) {
                toast.error("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
                return;
            }

            if (!meterId || !readingMonth) {
                toast.error("ไม่พบข้อมูลมิเตอร์หรือเดือน");
                return;
            }

            // จำกัดขนาดรูปไม่เกิน 15 MB
            if (file.size > 15 * 1024 * 1024) {
                toast.error("รูปภาพมีขนาดใหญ่เกิน 15 MB");
                return;
            }

            window.__activeMeterReadingId = readingId || null;
            window.__activeMeterId = meterId;
            window.__activeMeterReadingMonth = readingMonth;

            console.log("================================");
            console.log("🖼️ DEVICE IMAGE UPLOAD");
            console.log("File:", file.name);
            console.log("Size:", file.size);
            console.log("ReadingID:", readingId);
            console.log("MeterID:", meterId);
            console.log("ReadingMonth:", readingMonth);
            console.log("================================");

            try {
                openFreehandCropDialog(
                    file,
                    readingId,
                    meterId,
                    readingMonth
                );
            } catch (error) {
                console.error("UPLOAD IMAGE ERROR:", error);
                toast.error("ไม่สามารถเปิดภาพเพื่อครอปได้");
            }

        });

        document.documentElement.dataset.meterUploadDelegated = "1";
    }
}

// ============================================================

// CAMERA DIALOG

// ============================================================

function openCameraDialog(

    readingId,

    meterId,

    readingMonth

) {

    console.log(

        "================================"

    );

    console.log(

        "📷 OPEN CAMERA DIALOG"

    );

    console.log(

        "ReadingID:",

        readingId

    );

    console.log(

        "MeterID:",

        meterId

    );

    console.log(

        "ReadingMonth:",

        readingMonth

    );

    console.log(

        "================================"

    );

    // =========================================================

    // Save current meter information

    // =========================================================

    window.__activeMeterReadingId =

        readingId || null;

    window.__activeMeterId =

        meterId;

    window.__activeMeterReadingMonth =

        readingMonth;

    // =========================================================

    // Camera Modal

    // =========================================================

    openModal({

        title:

            "📷 ถ่ายรูปมิเตอร์",

        size:

            "lg",

        bodyHtml: `

            <div class="meter-camera">

                <div

                    class="meter-camera-frame"

                    id="meterCameraFrame"

                >

                    <video

                        id="meterCameraVideo"

                        autoplay

                        playsinline

                        muted

                    ></video>

                    <div

                        class="meter-guide-frame"

                        id="meterGuideFrame"

                    >

                        <div

                            class="guide-corner top-left"

                        ></div>

                        <div

                            class="guide-corner top-right"

                        ></div>

                        <div

                            class="guide-corner bottom-left"

                        ></div>

                        <div

                            class="guide-corner bottom-right"

                        ></div>

                        <div

                            class="meter-guide-text"

                        >

                            วางเลขมิเตอร์ให้อยู่ในกรอบ

                        </div>

                    </div>

                    <div

                        id="meterCameraStatus"

                        class="meter-camera-status"

                    >

                        กำลังเปิดกล้อง...

                    </div>

                </div>

                <div

                    style="

                        text-align:center;

                        margin-top:12px;

                        color:#64748b;

                        font-size:14px;

                    "

                >

                    จัดเลขมิเตอร์ให้อยู่ในกรอบ

                    แล้วกดปุ่มถ่ายภาพ

                </div>

                <div

                    style="

                        display:flex;

                        justify-content:center;

                        gap:10px;

                        margin-top:16px;

                    "

                >

                    <button

                        type="button"

                        id="captureMeterBtn"

                        class="btn btn-primary"

                    >

                        📷 ถ่ายภาพ

                    </button>

                </div>

                <canvas

                    id="meterCaptureCanvas"

                    style="display:none;"

                ></canvas>

            </div>

        `,

        buttons: [

            {

                label:

                    "ยกเลิก",

                className:

                    "btn-outline",

                onClick() {

                    stopCamera();

                }

            }

        ]

    });

    startCamera();

}


function bindManualCropSelection() {
    // ขั้นตอนใหม่: ถ่ายภาพเต็มก่อน แล้วจึงวาดเส้นครอปในหน้าถัดไป
    const status = document.querySelector("#meterCameraStatus");
    if (status) status.textContent = "จัดมิเตอร์ให้อยู่ในภาพ แล้วกดถ่ายภาพก่อน";
}


// ============================================================

// START CAMERA

// ============================================================

async function startCamera() {

    const video =

        document.querySelector(

            "#meterCameraVideo"

        );

    const status =

        document.querySelector(

            "#meterCameraStatus"

        );

    if (!video) {

        console.error(

            "❌ ไม่พบ video element"

        );

        return;

    }

    try {

        if (

            !navigator.mediaDevices ||

            !navigator.mediaDevices.getUserMedia

        ) {

            throw new Error(

                "เบราว์เซอร์ไม่รองรับการเปิดกล้อง"

            );

        }

        activeCameraStream =

            await navigator.mediaDevices.getUserMedia({

                video: {

                    facingMode: {

                        ideal: "environment"

                    },

                    width: {

                        ideal: 1280

                    },

                    height: {

                        ideal: 720

                    }

                },

                audio: false

            });

        video.srcObject =

            activeCameraStream;

        await video.play();

        if (status) {

            status.textContent =

                "พร้อมถ่ายภาพ";

            status.style.background =

                "rgba(22,163,74,0.85)";

        }

        bindManualCropSelection();
        bindCaptureButton();

    }

    catch (error) {

        console.error(

            "❌ Camera error:",

            error

        );

        if (status) {

            status.textContent =

                "ไม่สามารถเปิดกล้องได้";

            status.style.background =

                "rgba(220,38,38,0.9)";

        }

        toast.error(

            "ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตการใช้กล้อง"

        );

    }

}

// ============================================================

// CAPTURE BUTTON

// ============================================================

function bindCaptureButton() {

    const button =

        document.querySelector(

            "#captureMeterBtn"

        );

    if (!button) {

        console.error(

            "❌ ไม่พบปุ่ม captureMeterBtn"

        );

        return;

    }

    button.addEventListener(

        "click",

        captureMeterImage

    );

}

// ============================================================

// CAPTURE IMAGE

// ============================================================

async function captureMeterImage() {
    const originalReadingId = window.__activeMeterReadingId;
    const meterId = window.__activeMeterId;
    const readingMonth = window.__activeMeterReadingMonth;
    const video = document.querySelector("#meterCameraVideo");
    const canvas = document.querySelector("#meterCaptureCanvas");
    const guide = document.querySelector("#meterGuideFrame");

    if (!meterId || !readingMonth) {
        toast.error("ไม่พบข้อมูลมิเตอร์หรือเดือน");
        return;
    }
    if (!video?.videoWidth || !video?.videoHeight || !canvas || !guide) {
        toast.error("กล้องยังไม่พร้อม กรุณารอสักครู่แล้วลองใหม่");
        return;
    }

    // ครอปจากตำแหน่งกรอบสีเขียวที่เห็นบนหน้าจอ ไปยังพิกัดภาพจริงจากกล้อง
    const videoRect = video.getBoundingClientRect();
    const guideRect = guide.getBoundingClientRect();
    if (!videoRect.width || !videoRect.height) {
        toast.error("ไม่สามารถคำนวณกรอบกล้องได้");
        return;
    }

    const objectFit = window.getComputedStyle(video).objectFit || "cover";
    const scale = objectFit === "contain"
        ? Math.min(videoRect.width / video.videoWidth, videoRect.height / video.videoHeight)
        : Math.max(videoRect.width / video.videoWidth, videoRect.height / video.videoHeight);

    const renderedWidth = video.videoWidth * scale;
    const renderedHeight = video.videoHeight * scale;
    const offsetX = (videoRect.width - renderedWidth) / 2;
    const offsetY = (videoRect.height - renderedHeight) / 2;

    // ตำแหน่งกรอบเมื่อเทียบกับพื้นที่ video ที่แสดงบนหน้าจอ
    const displayLeft = Math.max(0, guideRect.left - videoRect.left);
    const displayTop = Math.max(0, guideRect.top - videoRect.top);
    const displayRight = Math.min(videoRect.width, guideRect.right - videoRect.left);
    const displayBottom = Math.min(videoRect.height, guideRect.bottom - videoRect.top);

    let sx = (displayLeft - offsetX) / scale;
    let sy = (displayTop - offsetY) / scale;
    let sw = (displayRight - displayLeft) / scale;
    let sh = (displayBottom - displayTop) / scale;

    // ตัดพิกัดให้อยู่ภายในภาพต้นฉบับ
    sx = Math.max(0, Math.floor(sx));
    sy = Math.max(0, Math.floor(sy));
    sw = Math.min(video.videoWidth - sx, Math.ceil(sw));
    sh = Math.min(video.videoHeight - sy, Math.ceil(sh));

    if (sw < 20 || sh < 20) {
        toast.error("กรอบกล้องเล็กเกินไป กรุณาปรับกรอบแล้วถ่ายใหม่");
        return;
    }

    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
        toast.error("ไม่สามารถสร้างภาพจากกล้องได้");
        return;
    }

    // บันทึกเฉพาะพื้นที่ในกรอบกล้อง ไม่บันทึกภาพรอบนอก
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(async blob => {
        if (!blob) {
            toast.error("ไม่สามารถสร้างรูปภาพได้");
            return;
        }

        const file = new File([blob], `meter-${Date.now()}.jpg`, {
            type: "image/jpeg"
        });

        stopCamera();
        closeModal();
        openFreehandCropDialog(file, originalReadingId, meterId, readingMonth);
    }, "image/jpeg", 0.95);
}

// ============================================================
// RECTANGLE CROP AFTER CAPTURE
// ============================================================

function openFreehandCropDialog(originalFile, originalReadingId, meterId, readingMonth) {
    const objectUrl = URL.createObjectURL(originalFile);

    openModal({
        title: "✂️ ปรับกรอบหน้าจอมิเตอร์ 4 มุม",
        size: "lg",
        bodyHtml: `
            <div style="padding:8px;">
                <p style="margin:0 0 10px;color:#475569;font-size:14px;line-height:1.6;">
                    ลากจุดสีเขียวทั้ง 4 มุมให้ตรงกับขอบหน้าจอมิเตอร์
                    ระบบจะปรับภาพที่เอียงให้เป็นสี่เหลี่ยมตรงก่อนส่ง OCR
                </p>

                <div style="
                    width:100%;
                    background:#0f172a;
                    border-radius:10px;
                    padding:8px;
                    box-sizing:border-box;
                    overflow:hidden;
                ">
                    <div id="polygonCropStage" style="
                        position:relative;
                        width:fit-content;
                        max-width:100%;
                        margin:auto;
                        line-height:0;
                        touch-action:none;
                    ">
                        <img
                            id="polygonCropImage"
                            src="${objectUrl}"
                            alt="ภาพมิเตอร์"
                            style="
                                display:block;
                                max-width:100%;
                                max-height:55vh;
                                width:auto;
                                height:auto;
                                user-select:none;
                                -webkit-user-drag:none;
                            "
                        >
                        <canvas
                            id="polygonCropCanvas"
                            style="
                                position:absolute;
                                inset:0;
                                width:100%;
                                height:100%;
                                touch-action:none;
                                cursor:crosshair;
                            "
                        ></canvas>
                    </div>
                </div>

                <div id="polygonCropStatus" style="
                    margin-top:10px;
                    padding:10px;
                    background:#f0fdf4;
                    border-radius:8px;
                    color:#166534;
                    font-size:13px;
                    line-height:1.6;
                ">
                    กำลังเตรียมภาพ...
                </div>

                <div style="
                    display:flex;
                    gap:8px;
                    justify-content:center;
                    margin-top:12px;
                    flex-wrap:wrap;
                ">
                    <button
                        type="button"
                        id="polygonCropResetBtn"
                        class="btn btn-outline"
                        style="min-height:44px;padding:10px 18px;"
                    >
                        ↩ รีเซ็ตกรอบ
                    </button>
                </div>

                <div style="
                    margin-top:10px;
                    font-size:12px;
                    color:#64748b;
                    text-align:center;
                ">
                    ลากจุดมุมทั้ง 4 ให้ครอบหน้าจอและตัวเลขครบทุกหลัก
                </div>
            </div>
        `,
        buttons: [
            {
                label: "ถ่ายใหม่",
                className: "btn-outline",
                onClick() {
                    URL.revokeObjectURL(objectUrl);

                    setTimeout(() => {
                        openCameraDialog(
                            originalReadingId,
                            meterId,
                            readingMonth
                        );
                    }, 100);
                }
            },
            {
                label: "ปรับภาพและอ่าน OCR",
                className: "btn-primary",
                async onClick() {
                    const image = document.querySelector("#polygonCropImage");
                    const canvas = document.querySelector("#polygonCropCanvas");
                    const status = document.querySelector("#polygonCropStatus");

                    if (!image?.naturalWidth || !canvas?._points) {
                        toast.error("ภาพยังไม่พร้อม กรุณารอสักครู่");
                        return;
                    }

                    const displayPoints = canvas._points;
                    const scaleX = image.naturalWidth / canvas.clientWidth;
                    const scaleY = image.naturalHeight / canvas.clientHeight;

                    const points = displayPoints.map(point => ({
                        x: point.x * scaleX,
                        y: point.y * scaleY
                    }));

                    // ตรวจสอบพื้นที่และรูปร่างของกรอบ
                    const cross = (a, b, c) =>
                        (b.x - a.x) * (c.y - b.y) -
                        (b.y - a.y) * (c.x - b.x);

                    const crosses = [
                        cross(points[0], points[1], points[2]),
                        cross(points[1], points[2], points[3]),
                        cross(points[2], points[3], points[0]),
                        cross(points[3], points[0], points[1])
                    ];

                    const allSameDirection =
                        crosses.every(value => value > 0) ||
                        crosses.every(value => value < 0);

                    if (!allSameDirection) {
                        toast.error("กรอบ 4 มุมไขว้กัน กรุณาปรับจุดใหม่");
                        return;
                    }

                    const distance = (a, b) =>
                        Math.hypot(b.x - a.x, b.y - a.y);

                    const topWidth = distance(points[0], points[1]);
                    const bottomWidth = distance(points[3], points[2]);
                    const leftHeight = distance(points[0], points[3]);
                    const rightHeight = distance(points[1], points[2]);

                    const outputWidth = Math.round(
                        (topWidth + bottomWidth) / 2
                    );

                    const outputHeight = Math.round(
                        (leftHeight + rightHeight) / 2
                    );

                    if (
                        outputWidth < 30 ||
                        outputHeight < 20 ||
                        outputWidth > 10000 ||
                        outputHeight > 10000
                    ) {
                        toast.error("กรอบที่เลือกมีขนาดไม่เหมาะสม กรุณาปรับใหม่");
                        return;
                    }

                    const output = document.createElement("canvas");
                    output.width = outputWidth;
                    output.height = outputHeight;

                    const ctx = output.getContext("2d");

                    if (!ctx) {
                        toast.error("ไม่สามารถสร้างภาพที่ปรับมุมได้");
                        return;
                    }

                    // คำนวณตำแหน่งบนภาพต้นฉบับด้วย Bilinear Mapping
                    // แบ่งภาพเป็นช่องเล็ก ๆ แล้วปรับแต่ละช่อง
                    // เพื่อแก้ภาพเอียงให้เป็นสี่เหลี่ยมตรง
                    const GRID = 16;

                    const sourcePoint = (u, v) => {
                        const [p0, p1, p2, p3] = points;

                        return {
                            x:
                                (1 - u) * (1 - v) * p0.x +
                                u * (1 - v) * p1.x +
                                u * v * p2.x +
                                (1 - u) * v * p3.x,
                            y:
                                (1 - u) * (1 - v) * p0.y +
                                u * (1 - v) * p1.y +
                                u * v * p2.y +
                                (1 - u) * v * p3.y
                        };
                    };

                    // วาดสามเหลี่ยมโดยใช้ Affine Transform
                    const drawTriangle = (src, dst) => {
                        const [s0, s1, s2] = src;
                        const [d0, d1, d2] = dst;

                        const denominator =
                            s0.x * (s1.y - s2.y) +
                            s1.x * (s2.y - s0.y) +
                            s2.x * (s0.y - s1.y);

                        if (Math.abs(denominator) < 0.000001) return;

                        const a = (
                            d0.x * (s1.y - s2.y) +
                            d1.x * (s2.y - s0.y) +
                            d2.x * (s0.y - s1.y)
                        ) / denominator;

                        const c = (
                            d0.x * (s2.x - s1.x) +
                            d1.x * (s0.x - s2.x) +
                            d2.x * (s1.x - s0.x)
                        ) / denominator;

                        const e = (
                            d0.x * (s1.x * s2.y - s2.x * s1.y) +
                            d1.x * (s2.x * s0.y - s0.x * s2.y) +
                            d2.x * (s0.x * s1.y - s1.x * s0.y)
                        ) / denominator;

                        const b = (
                            d0.y * (s1.y - s2.y) +
                            d1.y * (s2.y - s0.y) +
                            d2.y * (s0.y - s1.y)
                        ) / denominator;

                        const d = (
                            d0.y * (s2.x - s1.x) +
                            d1.y * (s0.x - s2.x) +
                            d2.y * (s1.x - s0.x)
                        ) / denominator;

                        const f = (
                            d0.y * (s1.x * s2.y - s2.x * s1.y) +
                            d1.y * (s2.x * s0.y - s0.x * s2.y) +
                            d2.y * (s0.x * s1.y - s1.x * s0.y)
                        ) / denominator;

                        ctx.save();

                        ctx.beginPath();
                        ctx.moveTo(d0.x, d0.y);
                        ctx.lineTo(d1.x, d1.y);
                        ctx.lineTo(d2.x, d2.y);
                        ctx.closePath();
                        ctx.clip();

                        ctx.setTransform(a, b, c, d, e, f);
                        ctx.drawImage(image, 0, 0);

                        ctx.restore();
                    };

                    for (let row = 0; row < GRID; row++) {
                        for (let col = 0; col < GRID; col++) {
                            const u0 = col / GRID;
                            const u1 = (col + 1) / GRID;
                            const v0 = row / GRID;
                            const v1 = (row + 1) / GRID;

                            const s00 = sourcePoint(u0, v0);
                            const s10 = sourcePoint(u1, v0);
                            const s11 = sourcePoint(u1, v1);
                            const s01 = sourcePoint(u0, v1);

                            const x0 = u0 * outputWidth;
                            const x1 = u1 * outputWidth;
                            const y0 = v0 * outputHeight;
                            const y1 = v1 * outputHeight;

                            const d00 = { x: x0, y: y0 };
                            const d10 = { x: x1, y: y0 };
                            const d11 = { x: x1, y: y1 };
                            const d01 = { x: x0, y: y1 };

                            drawTriangle(
                                [s00, s10, s11],
                                [d00, d10, d11]
                            );

                            drawTriangle(
                                [s00, s11, s01],
                                [d00, d11, d01]
                            );
                        }
                    }

                    output.toBlob(async blob => {
                        if (!blob) {
                            toast.error("ไม่สามารถสร้างภาพที่ปรับมุมได้");
                            return;
                        }

                        const correctedFile = new File(
                            [blob],
                            `meter-perspective-${Date.now()}.jpg`,
                            { type: "image/jpeg" }
                        );

                        URL.revokeObjectURL(objectUrl);
                        closeModal();

                        await processCapturedMeterFile(
                            correctedFile,
                            originalReadingId,
                            meterId,
                            readingMonth
                        );
                    }, "image/jpeg", 0.95);
                }
            }
        ]
    });

    const image = document.querySelector("#polygonCropImage");
    const canvas = document.querySelector("#polygonCropCanvas");
    const status = document.querySelector("#polygonCropStatus");
    const resetButton = document.querySelector("#polygonCropResetBtn");

    if (!image || !canvas) return;

    let resizeObserver = null;

    const setupCanvas = () => {
        const rect = image.getBoundingClientRect();

        if (!rect.width || !rect.height) return;

        const dpr = window.devicePixelRatio || 1;

        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;

        canvas._dpr = dpr;
        canvas._dragIndex = -1;

        // เริ่มต้นด้วยกรอบ 4 มุมที่มีขอบเผื่อไว้
        // ผู้ใช้สามารถลากแต่ละมุมไปยังขอบหน้าจอจริงได้
        canvas._points = [
            { x: rect.width * 0.08, y: rect.height * 0.08 },
            { x: rect.width * 0.92, y: rect.height * 0.08 },
            { x: rect.width * 0.92, y: rect.height * 0.92 },
            { x: rect.width * 0.08, y: rect.height * 0.92 }
        ];

        redraw();

        if (status) {
            status.textContent =
                "ลากจุดทั้ง 4 มุมให้ตรงกับขอบหน้าจอมิเตอร์";
        }
    };

    const redraw = () => {
        const ctx = canvas.getContext("2d");
        if (!ctx || !canvas._points) return;

        const dpr = canvas._dpr || 1;
        const points = canvas._points;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(
            0,
            0,
            canvas.width / dpr,
            canvas.height / dpr
        );

        // พื้นที่ภายในกรอบ
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);

        for (let i = 1; i < 4; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }

        ctx.closePath();
        ctx.fillStyle = "rgba(34,197,94,0.16)";
        ctx.fill();

        // เส้นขอบ
        ctx.strokeStyle = "#22c55e";
        ctx.lineWidth = 3;
        ctx.stroke();

        // จุดมุมทั้ง 4
        points.forEach((point, index) => {
            ctx.beginPath();
            ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);

            ctx.fillStyle = "#ffffff";
            ctx.fill();

            ctx.lineWidth = 4;
            ctx.strokeStyle = "#16a34a";
            ctx.stroke();

            ctx.fillStyle = "#166534";
            ctx.font = "bold 11px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(index + 1), point.x, point.y);
        });
    };

    const getPoint = event => {
        const rect = canvas.getBoundingClientRect();

        return {
            x: Math.max(
                0,
                Math.min(event.clientX - rect.left, rect.width)
            ),
            y: Math.max(
                0,
                Math.min(event.clientY - rect.top, rect.height)
            )
        };
    };

    const findNearestHandle = point => {
        let nearestIndex = -1;
        let nearestDistance = 28;

        canvas._points.forEach((handle, index) => {
            const distance = Math.hypot(
                point.x - handle.x,
                point.y - handle.y
            );

            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestIndex = index;
            }
        });

        return nearestIndex;
    };

    canvas.onpointerdown = event => {
        event.preventDefault();

        const point = getPoint(event);
        const index = findNearestHandle(point);

        if (index === -1) {
            if (status) {
                status.textContent =
                    "กรุณาลากที่จุดวงกลมสีเขียวทั้ง 4 จุดเท่านั้น";
            }
            return;
        }

        canvas._dragIndex = index;
        canvas.setPointerCapture(event.pointerId);
    };

    canvas.onpointermove = event => {
        if (canvas._dragIndex === -1) return;

        event.preventDefault();

        const point = getPoint(event);

        canvas._points[canvas._dragIndex] = point;

        redraw();

        if (status) {
            status.textContent =
                `กำลังปรับจุดมุมที่ ${canvas._dragIndex + 1}`;
        }
    };

    const finishDrag = () => {
        if (canvas._dragIndex === -1) return;

        canvas._dragIndex = -1;

        if (status) {
            status.textContent =
                "ปรับกรอบแล้ว ตรวจสอบว่าครอบหน้าจอและตัวเลขครบทั้ง 4 หลัก";
        }
    };

    canvas.onpointerup = finishDrag;
    canvas.onpointercancel = finishDrag;

    resetButton?.addEventListener("click", setupCanvas);

    image.addEventListener("load", setupCanvas, { once: true });

    if (image.complete && image.naturalWidth) {
        setupCanvas();
    }

    // ปรับขนาด canvas หากขนาดภาพเปลี่ยน
    if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
            if (!image.complete || !image.naturalWidth) return;

            setupCanvas();
        });

        resizeObserver.observe(image);
    }
}

// ============================================================
// PROCESS CROPPED IMAGE THROUGH EXISTING READING WORKFLOW
// ============================================================

async function processCapturedMeterFile(file, originalReadingId, meterId, readingMonth) {
    console.log("📷 Cropped meter image ready:", file.name, file.size);

    let readingId = originalReadingId;
    if (!readingId || readingId === "undefined" || readingId === "null") {
        try {
            showLoadingDialog();
            const draftResponse = await createMeterReadingDraft({
                MeterID: Number(meterId),
                ReadingMonth: readingMonth
            });
            const draftData = draftResponse?.data ?? draftResponse;
            const createdReading = draftData?.data ?? draftData;
            readingId = createdReading?.ReadingID;
            if (!readingId) {
                throw new Error(draftData?.message || "Backend ไม่ได้ส่ง ReadingID กลับมา");
            }
            window.__activeMeterReadingId = readingId;
            closeModal();
            toast.success(`สร้างรายการจดมิเตอร์แล้ว (ReadingID: ${readingId})`);
        } catch (error) {
            closeModal();
            console.error("❌ CREATE DRAFT READING ERROR:", error);
            toast.error(error?.message || "ไม่สามารถสร้างรายการจดมิเตอร์ได้");
            return;
        }
    }

    if (!readingId) {
        toast.error("ไม่พบ ReadingID หลังจากสร้างรายการ");
        return;
    }

    showLoadingDialog();
    try {
        const response = await uploadMeterImage(file, readingId);
        closeModal();
        showResultDialog(readingId, response.data);
    } catch (error) {
        closeModal();
        console.error("❌ OCR ERROR:", error);
        toast.error(error?.message || "AI อ่านภาพไม่สำเร็จ");
    }
}

// ============================================================

// STOP CAMERA

// ============================================================

function stopCamera() {

    if (!activeCameraStream) {

        return;

    }

    activeCameraStream

        .getTracks()

        .forEach(track => {

            track.stop();

        });

    activeCameraStream =

        null;

    console.log(

        "📷 Camera stopped"

    );

}

// ============================================================

// LOADING

// ============================================================

function showLoadingDialog() {

    openModal({

        title:

            "AI กำลังอ่านเลขมิเตอร์",

        size:

            "sm",

        bodyHtml: `

            <div

                style="

                    text-align:center;

                    padding:20px;

                "

            >

                <div class="spinner"></div>

                <p

                    style="

                        margin-top:15px;

                    "

                >

                    AI กำลังดำเนินการ

                    <br>

                    กรุณารอสักครู่...

                </p>

            </div>

        `

    });

}



// ============================================================

// RESULT DIALOG

// ============================================================



function showResultDialog(
    readingId,
    result
) {
    if (!readingId) {
        toast.error("ไม่พบ ReadingID");
        return;
    }

    if (!result) {
        toast.error("ไม่พบผลลัพธ์จาก AI");
        return;
    }

    console.log("================================");
    console.log("🤖 SHOW OCR RESULT");
    console.log("ReadingID:", readingId);
    console.log("OCR Result:", result);
    console.log("================================");

    const status = String(result.status || "").toUpperCase();
    const isSuccess = status === "SUCCESS";
    const isIncomplete =
        status === "UNCERTAIN" &&
        String(result.uncertainReason || "").toUpperCase() === "OCR_INCOMPLETE";

    const confidence =
        result.confidence !== null && result.confidence !== undefined
            ? Math.round(Number(result.confidence) * 100)
            : 0;

    const minimumConfidence =
        result.minimumConfidence !== null && result.minimumConfidence !== undefined
            ? Math.round(Number(result.minimumConfidence) * 100)
            : 0;

    const isEstimated =
        result.status === "AI_ESTIMATED" ||
        result.requiresConfirmation === true;

    const estimatedDigits = Array.isArray(result.digits)
        ? result.digits.filter(
              item =>
                  item.estimated === true ||
                  item.source === "AI_ESTIMATED"
          )
        : [];

    const estimatedText =
        estimatedDigits.length > 0
            ? estimatedDigits
                  .map(
                      item =>
                          `หลักที่ ${item.position}: ${item.digit} ` +
                          `(AI ประเมินจาก "${item.rawText || "-"}")`
                  )
                  .join("<br>")
            : "";

    const manualValue =
        result.meterReading !== null && result.meterReading !== undefined
            ? String(result.meterReading)
            : "";

    // =========================================================
    // OCR INCOMPLETE
    // =========================================================
    if (isIncomplete) {
        openModal({
            title: "⚠️ อ่านเลขมิเตอร์ไม่ครบ",
            size: "sm",
            bodyHtml: `
                <div style="text-align:center;padding:12px;">
                    <div style="font-size:52px;margin-bottom:10px;">⚠️</div>

                    <div style="
                        font-size:20px;
                        font-weight:700;
                        color:#dc2626;
                        margin-bottom:10px;
                    ">
                        AI อ่านเลขมิเตอร์ไม่ครบ
                    </div>

                    <div style="
                        font-size:14px;
                        color:#64748b;
                        line-height:1.7;
                        margin-bottom:16px;
                    ">
                        ระบบไม่สามารถอ่านเลขมิเตอร์ครบทั้ง 4 หลักได้
                        <br>
                        กรุณาถ่ายภาพใหม่ให้เห็นตัวเลขทั้งหมดชัดเจน
                    </div>

                    <div style="
                        background:#f8fafc;
                        border:1px solid #e2e8f0;
                        border-radius:10px;
                        padding:12px;
                        text-align:left;
                        font-size:13px;
                        color:#475569;
                        line-height:1.7;
                    ">
                        <strong>📷 คำแนะนำในการถ่ายภาพ</strong>
                        <br>• วางเลขมิเตอร์ให้อยู่ตรงกลางกรอบ
                        <br>• ให้เห็นตัวเลขครบทั้ง 4 หลัก
                        <br>• ถือโทรศัพท์ให้นิ่ง
                        <br>• หลีกเลี่ยงภาพเบลอและแสงสะท้อน
                    </div>
                </div>
            `,
            buttons: [
                {
                    label: "✏️ กรอกเลขเอง",
                    className: "btn-outline",
                    onClick() {
                        showManualMeterEntryDialog(readingId);
                    }
                },
                {
                    label: "📷 ถ่ายใหม่",
                    className: "btn-primary",
                    onClick() {
                        setTimeout(() => {
                            openCameraDialog(
                                readingId,
                                window.__activeMeterId,
                                window.__activeMeterReadingMonth
                            );
                        }, 100);
                    }
                }
            ]
        });

        return;
    }

    // =========================================================
    // OTHER NON-SUCCESS RESULT
    // =========================================================
    if (!isSuccess) {
        openModal({
            title: "⚠️ AI อ่านเลขมิเตอร์ไม่สำเร็จ",
            size: "sm",
            bodyHtml: `
                <div style="text-align:center;padding:12px;">
                    <div style="font-size:48px;margin-bottom:10px;">⚠️</div>

                    <div style="
                        font-size:18px;
                        font-weight:700;
                        color:#dc2626;
                        margin-bottom:10px;
                    ">
                        ไม่สามารถอ่านเลขมิเตอร์ได้
                    </div>

                    <div style="
                        font-size:14px;
                        color:#64748b;
                        line-height:1.7;
                    ">
                        กรุณาถ่ายภาพใหม่ หรือกรอกเลขมิเตอร์ด้วยตนเอง
                    </div>
                </div>
            `,
            buttons: [
                {
                    label: "✏️ กรอกเลขเอง",
                    className: "btn-outline",
                    onClick() {
                        showManualMeterEntryDialog(readingId);
                    }
                },
                {
                    label: "📷 ถ่ายใหม่",
                    className: "btn-primary",
                    onClick() {
                        setTimeout(() => {
                            openCameraDialog(
                                readingId,
                                window.__activeMeterId,
                                window.__activeMeterReadingMonth
                            );
                        }, 100);
                    }
                }
            ]
        });

        return;
    }

    // =========================================================
    // SUCCESS RESULT
    // =========================================================
    const confidenceColor =
        isEstimated
            ? "#d97706"
            : confidence >= 95
                ? "#16a34a"
                : confidence >= 80
                    ? "#f59e0b"
                    : "#dc2626";

    openModal({
        title:
            isEstimated
                ? "⚠️ AI ประเมินเลขมิเตอร์"
                : "AI อ่านเลขมิเตอร์",

        bodyHtml: `
            <div style="text-align:center;padding:10px;">
                <div style="
                    font-size:15px;
                    color:#64748b;
                    margin-bottom:10px;
                ">
                    AI วิเคราะห์ภาพเสร็จแล้ว
                </div>

                <div style="
                    font-size:52px;
                    font-weight:700;
                    color:#2563eb;
                    margin-bottom:8px;
                    letter-spacing:3px;
                ">
                    ${result.blackDigits ?? "-"}
                </div>

                <div style="
                    font-size:15px;
                    color:${confidenceColor};
                    font-weight:600;
                    margin-bottom:8px;
                ">
                    ค่าเลขมิเตอร์ :
                    ${result.meterReading ?? "-"}
                    หน่วย
                </div>

                <div style="
                    font-size:14px;
                    color:#64748b;
                    margin-bottom:12px;
                ">
                    ความมั่นใจเฉลี่ย : ${confidence}%
                    <br>
                    ความมั่นใจต่ำสุด : ${minimumConfidence}%
                </div>

                ${
                    isEstimated
                        ? `
                            <div style="
                                background:#fff7ed;
                                border:1px solid #fdba74;
                                border-radius:10px;
                                padding:12px;
                                margin:12px 0;
                                text-align:left;
                                color:#9a3412;
                                font-size:14px;
                                line-height:1.6;
                            ">
                                <strong>⚠️ มีตัวเลขที่ AI ประเมิน</strong>
                                <br><br>
                                ${estimatedText}
                                <br><br>
                                กรุณาตรวจสอบตัวเลขก่อนยืนยัน
                            </div>
                        `
                        : ""
                }

                <div style="margin-top:16px;text-align:left;">
                    <label
                        for="aiMeterManualValue"
                        style="
                            display:block;
                            font-size:14px;
                            font-weight:600;
                            color:#334155;
                            margin-bottom:6px;
                        "
                    >
                        ค่ามิเตอร์ที่ต้องการบันทึก
                    </label>

                    <input
                        id="aiMeterManualValue"
                        type="number"
                        inputmode="numeric"
                        min="0"
                        step="1"
                        value="${manualValue}"
                        style="
                            width:100%;
                            box-sizing:border-box;
                            padding:12px;
                            border:1px solid #cbd5e1;
                            border-radius:8px;
                            font-size:20px;
                            text-align:center;
                        "
                    />
                </div>

                <div style="margin-top:14px;text-align:left;">
                    <label for="aiMeterRemark" style="display:block;font-size:14px;font-weight:600;color:#334155;margin-bottom:6px;">
                        หมายเหตุ (ถ้ามี)
                    </label>
                    <textarea id="aiMeterRemark" rows="3" maxlength="1000" placeholder="เช่น หน้าปัดมีรอยขีดข่วน / มีไอน้ำบังตัวเลข / ตัวเลขอ่านยาก"
                        style="width:100%;box-sizing:border-box;padding:11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;resize:vertical;"></textarea>
                </div>
                <div style="margin-top:10px;font-size:12px;color:#64748b;">
                    กด “ยืนยัน” เพื่อบันทึกค่ามิเตอร์และหมายเหตุลงระบบ
                </div>
            </div>
        `,

        buttons: [
            {
                label: "📷 ถ่ายใหม่",
                className: "btn-outline",
                onClick() {
                    setTimeout(() => {
                        openCameraDialog(
                            readingId,
                            window.__activeMeterId,
                            window.__activeMeterReadingMonth
                        );
                    }, 100);
                }
            },

            {
                label: "✓ ยืนยันค่าที่ตรวจสอบแล้ว",
                className: "btn-primary",
                async onClick() {
                    const input = document.querySelector(
                        "#aiMeterManualValue"
                    );

                    const value = input?.value?.trim();

                    if (!value || !/^\d+$/.test(value)) {
                        toast.error(
                            "กรุณาตรวจสอบและกรอกค่ามิเตอร์ให้ถูกต้อง"
                        );
                        return;
                    }

                    const remark = document.querySelector("#aiMeterRemark")?.value?.trim() || "";
                    await applyReading(
                        readingId,
                        Number(value),
                        result.attemptId,
                        remark
                    );
                }
            }
        ]
    });
}


// ============================================================
// MANUAL METER ENTRY
// ============================================================

function showManualMeterEntryDialog(readingId) {
    openModal({
        title: "✏️ กรอกเลขมิเตอร์",
        size: "sm",

        bodyHtml: `
            <div style="padding:10px;">
                <div style="
                    text-align:center;
                    font-size:14px;
                    color:#64748b;
                    line-height:1.6;
                    margin-bottom:14px;
                ">
                    กรุณากรอกเลขมิเตอร์ที่เห็นจากมิเตอร์จริง
                    <br>
                    ระบบจะบันทึกเป็นค่าที่ผู้ใช้ยืนยัน
                </div>

                <label
                    for="manualMeterValue"
                    style="
                        display:block;
                        font-size:14px;
                        font-weight:600;
                        color:#334155;
                        margin-bottom:6px;
                    "
                >
                    เลขมิเตอร์
                </label>

                <input
                    id="manualMeterValue"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    step="1"
                    placeholder="เช่น 179"
                    style="
                        width:100%;
                        box-sizing:border-box;
                        padding:13px;
                        border:1px solid #cbd5e1;
                        border-radius:8px;
                        font-size:22px;
                        text-align:center;
                    "
                />
                <label for="manualMeterRemark" style="display:block;margin:14px 0 6px;font-size:14px;font-weight:600;color:#334155;">หมายเหตุ (ถ้ามี)</label>
                <textarea id="manualMeterRemark" rows="3" maxlength="1000" placeholder="เช่น หน้าปัดมีรอยขีดข่วน หรือมีไอน้ำบังตัวเลข"
                    style="width:100%;box-sizing:border-box;padding:11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;resize:vertical;"></textarea>
            </div>
        `,

        buttons: [
            {
                label: "ยกเลิก",
                className: "btn-outline",
                onClick() {}
            },

            {
                label: "✓ บันทึกเลขนี้",
                className: "btn-primary",
                async onClick() {
                    const input = document.querySelector(
                        "#manualMeterValue"
                    );

                    const value = input?.value?.trim();

                    if (!value || !/^\d+$/.test(value)) {
                        toast.error(
                            "กรุณากรอกเลขมิเตอร์ให้ถูกต้อง"
                        );
                        return;
                    }

                    const remark = document.querySelector("#manualMeterRemark")?.value?.trim() || "";
                    await applyReading(
                        readingId,
                        Number(value),
                        null,
                        remark
                    );
                }
            }
        ]
    });
}


// ============================================================
// APPLY READING
// ============================================================


async function applyReading(
    readingId,
    value,
    attemptId = null,
    remark = ""
) {



    console.log(

        "================================"

    );



    console.log(

        "📝 APPLY AI READING"

    );



    console.log(

        "ReadingID:",

        readingId

    );



    console.log(

        "Value:",

        value

    );



    console.log(

        "AttemptID:",

        attemptId

    );



    console.log(

        "================================"

    );





    // ==========================================================

    // Validate ReadingID

    // ==========================================================



    if (

        readingId === undefined ||

        readingId === null ||

        readingId === ""

    ) {



        toast.error(

            "ไม่พบ ReadingID"

        );



        return;

    }





    // ==========================================================

    // Validate Value

    // ==========================================================



    const numericValue =

        Number(value);





    if (

        !Number.isFinite(numericValue) ||

        numericValue < 0 ||

        !Number.isInteger(numericValue)

    ) {



        toast.error(

            "ค่ามิเตอร์ไม่ถูกต้อง"

        );



        return;

    }





    // ==========================================================

    // Validate AttemptID

    // ==========================================================



    if (

        attemptId !== null &&

        attemptId !== undefined &&

        (

            !Number.isInteger(

                Number(attemptId)

            ) ||

            Number(attemptId) <= 0

        )

    ) {



        console.warn(

            "⚠️ AttemptID ไม่ถูกต้อง:",

            attemptId

        );



        attemptId = null;

    }





    // ==========================================================

    // STEP 1

    // บันทึก CurrentReading + AttemptID ลง Backend / TiDB

    // ==========================================================



    try {



        console.log(

            "💾 กำลังบันทึก CurrentReading ลงระบบ..."

        );



        console.log(

            "💾 AttemptID ที่ยืนยัน:",

            attemptId

        );





        const updateResponse =

            await updateMeterReading(



                readingId,



                {



                    CurrentReading:

                        numericValue,



                    Status:

                        "Verified",



                    AttemptID:

                        attemptId !== null

                            ? Number(attemptId)

                            : null,

                    Remark: remark

                }



            );





        console.log(

            "================================"

        );



        console.log(

            "✅ METER READING UPDATED"

        );



        console.log(

            "Response:",

            updateResponse

        );



        console.log(

            "================================"

        );





        // ======================================================

        // STEP 2

        // อัปเดตค่าบนหน้าเว็บหลังจาก Backend สำเร็จเท่านั้น

        // ======================================================



        const input =

            document.querySelector(

                `.current-reading[data-id="${readingId}"]`

            );





        if (!input) {



            console.warn(

                "⚠️ ไม่พบ Current Reading Input ในหน้าเว็บ:",

                readingId

            );



        }



        else {



            input.value =

                numericValue;





            input.dispatchEvent(



                new Event(

                    "input",

                    {

                        bubbles: true

                    }

                )



            );



        }





        // ======================================================

        // STEP 3

        // แจ้งผู้ใช้

        // ======================================================



        toast.success(

            `บันทึกเลขมิเตอร์ ${numericValue} เรียบร้อยแล้ว`

        );





        // ======================================================

        // STEP 4

        // ปิด Result Modal

        // ======================================================



        closeModal();





        console.log(

            "🟢 บันทึกเลขมิเตอร์สำเร็จ"

        );





        console.log(

            "🟢 Attempt ที่เลือก:",

            attemptId

        );



    }





    catch (error) {



        console.error(

            "❌ UPDATE METER READING ERROR:",

            error

        );





        // สำคัญ:

        // ถ้า Backend บันทึกไม่สำเร็จ

        // ห้ามหลอกผู้ใช้ว่าแก้ไขสำเร็จ



        toast.error(

            error?.message ||

            "ไม่สามารถบันทึกเลขมิเตอร์ได้"

        );



    }



}