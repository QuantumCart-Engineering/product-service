import fs from "node:fs";
import path from "node:path";

import { parse } from "dotenv";
import request from "supertest";

type App = Parameters<typeof request>[0];

interface IdentityEnvironment {
    ADMIN_EMAIL?: string;
    ADMIN_PASSWORD?: string;
}

interface LoginResponse {
    data?: {
        accessToken?: unknown;
    };
}

let cachedToken: string | undefined;

const readIdentityEnvironment = (): IdentityEnvironment => {
    const envPath = path.resolve(
        __dirname,
        "../../../../identity-service/.env"
    );

    if (!fs.existsSync(envPath)) {
        return {};
    }

    return parse(fs.readFileSync(envPath));
};

const resolveAdminCredentials = () => {
    const identityEnvironment =
        readIdentityEnvironment();

    const email =
        process.env.TEST_ADMIN_EMAIL ??
        process.env.ADMIN_EMAIL ??
        identityEnvironment.ADMIN_EMAIL;

    const password =
        process.env.TEST_ADMIN_PASSWORD ??
        process.env.ADMIN_PASSWORD ??
        identityEnvironment.ADMIN_PASSWORD;

    if (!email || !password) {
        throw new Error(
            "Integration-test admin credentials are not configured"
        );
    }

    return { email, password };
};

export const getAdminAccessToken = async (): Promise<string> => {
    if (cachedToken) {
        return cachedToken;
    }

    const identityServiceUrl = (
        process.env.IDENTITY_SERVICE_URL?.trim() ||
        "http://localhost:8001"
    ).replace(/\/+$/, "");

    const credentials = resolveAdminCredentials();

    const response = await fetch(
        `${identityServiceUrl}/api/v1/auth/login`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(credentials)
        }
    );

    if (!response.ok) {
        throw new Error(
            `Integration-test admin login failed with status ${response.status}`
        );
    }

    const body =
        (await response.json()) as LoginResponse;

    const accessToken = body.data?.accessToken;

    if (
        typeof accessToken !== "string" ||
        accessToken.length === 0
    ) {
        throw new Error(
            "Integration-test admin login did not return an access token"
        );
    }

    cachedToken = accessToken;

    return accessToken;
};

export const createAdminAgent = async (app: App) => {
    const accessToken =
        await getAdminAccessToken();

    const agent = request.agent(app);

    agent.use((req: request.Request) => {
        req.set(
            "Authorization",
            `Bearer ${accessToken}`
        );
    });

    return agent;
};
