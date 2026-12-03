import { env } from "../config/env";
import { AppError } from "../utils/app-error";

export interface InventoryStock {
    availableQuantity: number;
    reservedQuantity: number;
}

const parseStock = (body: unknown): InventoryStock => {
    const data = (
        body as {
            data?: {
                available_quantity?: unknown;
                reserved_quantity?: unknown;
            };
        }
    )?.data;

    if (
        typeof data?.available_quantity !== "number" ||
        typeof data?.reserved_quantity !== "number"
    ) {
        throw new AppError(
            "Inventory service returned an invalid stock response",
            502
        );
    }

    return {
        availableQuantity: data.available_quantity,
        reservedQuantity: data.reserved_quantity
    };
};

const errorMessage = async (
    response: Response
): Promise<string> => {
    try {
        const body = (await response.json()) as {
            message?: unknown;
            error?: { message?: unknown };
        };

        if (
            typeof body?.message === "string" &&
            body.message.trim()
        ) {
            return body.message;
        }

        if (
            typeof body?.error?.message === "string" &&
            body.error.message.trim()
        ) {
            return body.error.message;
        }
    } catch { }

    return `Inventory service request failed (${response.status})`;
};

const fetchWithTimeout = async (
    url: string,
    init: RequestInit
): Promise<Response> => {
    try {
        return await fetch(url, {
            ...init,
            signal: AbortSignal.timeout(3000)
        });
    } catch {
        throw new AppError(
            "Inventory service is unavailable",
            503
        );
    }
};

export const fetchInventoryStock = async (
    productId: string
): Promise<InventoryStock | null> => {
    const response = await fetchWithTimeout(
        `${env.inventoryServiceUrl}/api/v1/inventory/public/${encodeURIComponent(productId)}`,
        {
            method: "GET",
            headers: {
                accept: "application/json"
            }
        }
    );

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new AppError(
            await errorMessage(response),
            response.status >= 500 ? 502 : response.status
        );
    }

    return parseStock(await response.json());
};

// Stock adjustments are owned by Inventory Service; Product Service only reads stock.
