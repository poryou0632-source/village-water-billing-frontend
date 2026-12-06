import liff from "@line/liff";

export const LIFF_ID = "2012971018-rz7xGaZo";

export { liff };

let liffInitPromise = null;

export function initializeLiff() {
    if (!liffInitPromise) {
        liffInitPromise = liff.init({
            liffId: LIFF_ID,
            withLoginOnExternalBrowser: false
        }).catch(error => {
            liffInitPromise = null;
            throw error;
        });
    }

    return liffInitPromise;
}