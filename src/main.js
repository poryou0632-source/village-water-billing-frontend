// src/main.js — Vite entry point
import './css/style.css';
import { startApp } from './js/app.js';

function syncAppViewportHeight() {
    const height = window.visualViewport?.height || window.innerHeight;
    document.documentElement.style.setProperty(
        '--app-viewport-height',
        `${Math.round(height)}px`
    );
}

syncAppViewportHeight();
window.addEventListener('resize', syncAppViewportHeight, { passive: true });
window.visualViewport?.addEventListener('resize', syncAppViewportHeight, { passive: true });
window.addEventListener('orientationchange', () => {
    window.setTimeout(syncAppViewportHeight, 150);
}, { passive: true });
document.addEventListener('focusout', () => {
    window.setTimeout(syncAppViewportHeight, 250);
}, true);

document.addEventListener('DOMContentLoaded', startApp);
