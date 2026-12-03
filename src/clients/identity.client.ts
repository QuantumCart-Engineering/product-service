import { env } from "../config/env";
import { AppError } from "../utils/app-error";

export type IdentityRole = "CUSTOMER" | "ADMIN";

export interface VerifiedIdentity {
    userId: string;
    role: IdentityRole;
}

interface IdentityResponse {
    success?: boolean;
    data?: {
        id?: unknown;
        role?: unknown;
    };
}

const IDENTITY_TIMEOUT_MS = 5000;

export const verifyIdentity = async (
    authorization: string
): Promise<VerifiedIdentity> => {
    const controller = new AbortController();
    const timeout = setTimeout(
        () => controller.abort(),
        IDENTITY_TIMEOUT_MS
    );

    let response: Response;

    try {
        response = await fetch(
            `${env.identityServiceUrl}/api/v1/auth/me`,
            {
                headers: {
                    Authorization: authorization
                },
                signal: controller.signal
            }
        );
    } catch {
        throw new AppError(
            "Identity service unavailable",
            502
        );
    } finally {
        clearTimeout(timeout);
    }

    if (response.status === 401 || response.status === 403) {
        throw new AppError(
            "Invalid or expired token",
            401
        );
    }

    if (!response.ok) {
        throw new AppError(
            "Identity service unavailable",
            502
        );
    }

    let body: IdentityResponse;

    try {
        body = (await response.json()) as IdentityResponse;
    } catch {
        throw new AppError(
            "Invalid response from identity service",
            502
        );
    }

    if (
        body.success !== true ||
        !body.data ||
        typeof body.data.id !== "string" ||
        body.data.id.trim() === "" ||
        (body.data.role !== "CUSTOMER" &&
            body.data.role !== "ADMIN")
    ) {
        throw new AppError(
            "Invalid response from identity service",
            502
        );
    }

    return {
        userId: body.data.id,
        role: body.data.role
    };
};
