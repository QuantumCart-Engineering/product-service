import { AppError } from "../utils/app-error";

/**
 * Parse an optional positive-integer query parameter used by the
 * product reporting endpoints.
 */
export const parseLowStockThreshold = (
    value: unknown
): number => {
    if (value === undefined) {
        return 10;
    }

    if (
        typeof value !== "string" ||
        !/^\d+$/.test(value)
    ) {
        throw new AppError(
            "lowStockThreshold must be a non-negative integer",
            400
        );
    }

    const parsed = Number(value);

    if (parsed > 100000) {
        throw new AppError(
            "lowStockThreshold is too large",
            400
        );
    }

    return parsed;
};
