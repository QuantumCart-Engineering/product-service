import type { NextFunction, Request, Response } from "express";

import { verifyIdentity } from "../../clients/identity.client";
import {
    authMiddleware,
    requireAdmin
} from "../../middlewares/auth.middleware";
import { AppError } from "../../utils/app-error";

jest.mock("../../clients/identity.client");

const mockedVerifyIdentity = jest.mocked(verifyIdentity);

const createRequest = (options: {
    authorization?: string;
    spoofedUserId?: string;
    user?: {
        userId: string;
        role: "CUSTOMER" | "ADMIN";
    };
} = {}): Request => {
    const headers: Record<string, string> = {};

    if (options.spoofedUserId) {
        headers["x-user-id"] = options.spoofedUserId;
    }

    return {
        headers,
        user: options.user,
        header: jest.fn((name: string) => {
            if (name.toLowerCase() === "authorization") {
                return options.authorization;
            }

            return undefined;
        })
    } as unknown as Request;
};

describe("Product authentication middleware", () => {
    let response: Response;
    let next: jest.MockedFunction<NextFunction>;

    beforeEach(() => {
        jest.clearAllMocks();
        response = {} as Response;
        next = jest.fn();
    });

    it("rejects requests without an authorization header", async () => {
        await authMiddleware(createRequest(), response, next);

        expect(mockedVerifyIdentity).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode: 401,
                message: "Authentication required"
            })
        );
    });

    it("sets the verified identity and overwrites x-user-id", async () => {
        mockedVerifyIdentity.mockResolvedValue({
            userId: "verified-user",
            role: "ADMIN"
        });

        const request = createRequest({
            authorization: "Bearer valid-token",
            spoofedUserId: "spoofed-user"
        });

        await authMiddleware(request, response, next);

        expect(request.user).toEqual({
            userId: "verified-user",
            role: "ADMIN"
        });
        expect(request.headers["x-user-id"]).toBe("verified-user");
        expect(next).toHaveBeenCalledWith();
    });

    it("propagates identity verification failures", async () => {
        const error = new AppError(
            "Invalid or expired token",
            401
        );

        mockedVerifyIdentity.mockRejectedValue(error);

        await authMiddleware(
            createRequest({
                authorization: "Bearer invalid-token"
            }),
            response,
            next
        );

        expect(next).toHaveBeenCalledWith(error);
    });

    it("rejects customer roles from product report handlers", () => {
        requireAdmin(
            createRequest({
                user: {
                    userId: "user-1",
                    role: "CUSTOMER"
                }
            }),
            response,
            next
        );

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode: 403,
                message: "Insufficient permissions"
            })
        );
    });

    it("allows administrators through product report handlers", () => {
        requireAdmin(
            createRequest({
                user: {
                    userId: "admin-1",
                    role: "ADMIN"
                }
            }),
            response,
            next
        );

        expect(next).toHaveBeenCalledWith();
    });
});
