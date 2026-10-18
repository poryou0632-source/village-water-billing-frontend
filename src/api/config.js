// src/api/config.js
// Low-level HTTP client used by every *Api.js file.
// This is the ONLY place in the whole app that calls fetch() directly.

export const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL ||
    "/api";


export class ApiError extends Error {

    constructor(message, status, details) {

        super(message);

        this.name = "ApiError";

        this.status = status;

        this.details = details;

    }

}


async function request(path, options = {}) {

    const url =
        `${API_BASE_URL}${path}`;


    const config = {

        method:
            options.method || "GET",

        headers: {

            Accept:
                "application/json",

            ...(options.headers || {})

        }

    };


    // =====================================
    // JSON Request
    // =====================================

    if (
        options.body !== undefined
    ) {

        config.headers[
            "Content-Type"
        ] = "application/json";

        config.body =
            JSON.stringify(
                options.body
            );

    }


    // =====================================
    // File Upload
    // =====================================

    if (
        options.formData !== undefined
    ) {

        config.body =
            options.formData;

        // Browser จะสร้าง
        // multipart/form-data boundary ให้เอง

    }


    let response;


    try {

        response =
            await fetch(
                url,
                config
            );

    }

    catch (networkError) {

        throw new ApiError(

            "Unable to reach the server. Check your connection or API URL.",

            0,

            networkError

        );

    }


    const contentType =
        response.headers.get(
            "content-type"
        ) || "";


    const isJson =
        contentType.includes(
            "application/json"
        );


    const payload =
        isJson

            ? await response
                .json()
                .catch(() => null)

            : await response.text();


    if (!response.ok) {

        const message =

            (
                payload &&
                (
                    payload.message ||
                    payload.error
                )
            )

            ||

            `Request failed with status ${response.status}`;


        throw new ApiError(

            message,

            response.status,

            payload

        );

    }


    return payload;

}


export const http = {

    get(path) {

        return request(
            path,
            {
                method: "GET"
            }
        );

    },


    post(path, body) {

        return request(
            path,
            {
                method: "POST",
                body
            }
        );

    },


    put(path, body) {

        return request(
            path,
            {
                method: "PUT",
                body
            }
        );

    },


    patch(path, body) {

        return request(
            path,
            {
                method: "PATCH",
                body
            }
        );

    },


    delete(path) {

        return request(
            path,
            {
                method: "DELETE"
            }
        );

    },


    upload(path, formData) {

        return request(
            path,
            {
                method: "POST",
                formData
            }
        );

    }

};