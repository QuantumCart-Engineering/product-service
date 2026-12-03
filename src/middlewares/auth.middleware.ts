import type { NextFunction, Request, Response } from "express";

import {
    IdentityRole,
    verifyIdentity
} from "../clients/identity.client";
import { AppError } from "../utils/app-error";

declare global {
    namespace Express {
        interface Request {
            user?: {
                userId: string;
                role: IdentityRole;
            };
        }
    }
}

export const authMiddleware = async (
    request: Request,
    _response: Response,
    next: NextFunction
): Promise<void> => {
    const authorization = request.header("authorization");

    if (
        typeof authorization !== "string" ||
        authorization.trim() === ""
    ) {
        next(new AppError("Authentication required", 401));
        return;
    }

    try {
        const identity = await verifyIdentity(
            authorization.trim()
        );

        request.user = identity;
        request.headers["x-user-id"] = identity.userId;

        next();
    } catch (error) {
        next(error);
    }
};

export const requireAdmin = (
    request: Request,
    _response: Response,
    next: NextFunction
): void => {
    if (!request.user) {
        next(new AppError("Authentication required", 401));
        return;
    }

    if (request.user.role !== "ADMIN") {
        next(
            new AppError(
                "Insufficient permissions",
                403
            )
        );
        return;
    }

    next();
};
