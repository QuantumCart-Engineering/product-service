import dotenv from "dotenv";
import path from "path";

dotenv.config({
    quiet: true
});

if (process.env.NODE_ENV === "test") {
    dotenv.config({
        path: ".env.test",
        quiet: true,
        override: false
    });
}

const requiredEnv = (
    name: string
): string => {
    const value = process.env[name];

    if (
        value === undefined ||
        value.trim() === ""
    ) {
        throw new Error(
            `Missing required environment variable: ${name}`
        );
    }

    return value;
};

const positiveIntegerEnv = (
    name: string,
    defaultValue: number
): number => {
    const value = process.env[name];

    if (
        value === undefined ||
        value.trim() === ""
    ) {
        return defaultValue;
    }

    const parsed = Number(value);

    if (
        !Number.isInteger(parsed) ||
        parsed <= 0
    ) {
        throw new Error(
            `Environment variable ${name} must be a positive integer`
        );
    }

    return parsed;
};

const nonNegativeIntegerEnv = (
    name: string,
    defaultValue: number
): number => {
    const value = process.env[name];

    if (
        value === undefined ||
        value.trim() === ""
    ) {
        return defaultValue;
    }

    const parsed = Number(value);

    if (
        !Number.isInteger(parsed) ||
        parsed < 0
    ) {
        throw new Error(
            `Environment variable ${name} must be a non-negative integer`
        );
    }

    return parsed;
};

const booleanEnv = (
    name: string,
    defaultValue: boolean
): boolean => {
    const value = process.env[name];

    if (
        value === undefined ||
        value.trim() === ""
    ) {
        return defaultValue;
    }

    return !["false", "0", "no", "off"].includes(
        value.trim().toLowerCase()
    );
};

const nodeEnv =
    process.env.NODE_ENV || "development";

export const env = {
    nodeEnv,

    port:
        positiveIntegerEnv(
            "PORT",
            8002
        ),

    identityServiceUrl:
        process.env.IDENTITY_SERVICE_URL?.trim() ||
        "http://localhost:8001",

    inventoryServiceUrl:
        process.env.INVENTORY_SERVICE_URL?.trim() ||
        "http://localhost:8005",

    db: {
        host:
            requiredEnv("DB_HOST"),

        port:
            positiveIntegerEnv(
                "DB_PORT",
                3306
            ),

        user:
            requiredEnv("DB_USER"),

        password:
            requiredEnv("DB_PASSWORD"),

        name:
            requiredEnv("DB_NAME"),

        connectionLimit:
            positiveIntegerEnv(
                "DB_CONNECTION_LIMIT",
                10
            )
    },

    dbRoot: {
        user:
            requiredEnv("DB_ROOT_USER"),

        password:
            requiredEnv("DB_ROOT_PASSWORD")
    },

    uploads: {
        dir:
            process.env.UPLOAD_DIR &&
            process.env.UPLOAD_DIR.trim() !== ""
                ? process.env.UPLOAD_DIR
                : path.resolve(
                      process.cwd(),
                      "uploads"
                  ),

        maxFileSizeBytes:
            positiveIntegerEnv(
                "UPLOAD_MAX_FILE_SIZE_BYTES",
                5 * 1024 * 1024
            )
    },

    redis: {
        enabled:
            booleanEnv(
                "REDIS_ENABLED",
                nodeEnv !== "test"
            ),

        host:
            process.env.REDIS_HOST?.trim() ||
            "127.0.0.1",

        port:
            positiveIntegerEnv(
                "REDIS_PORT",
                6379
            ),

        password:
            process.env.REDIS_PASSWORD?.trim() ||
            undefined,

        database:
            nonNegativeIntegerEnv(
                "REDIS_DB",
                0
            ),

        keyPrefix:
            process.env.REDIS_KEY_PREFIX?.trim() ||
            "quantumcart:product:",

        connectTimeoutMs:
            positiveIntegerEnv(
                "REDIS_CONNECT_TIMEOUT_MS",
                2000
            ),

        productTtlSeconds:
            positiveIntegerEnv(
                "REDIS_PRODUCT_TTL_SECONDS",
                300
            ),

        productListTtlSeconds:
            positiveIntegerEnv(
                "REDIS_PRODUCT_LIST_TTL_SECONDS",
                60
            ),

        versionTtlSeconds:
            positiveIntegerEnv(
                "REDIS_VERSION_TTL_SECONDS",
                86400
            )
    }
};