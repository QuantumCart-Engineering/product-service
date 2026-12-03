import request from "supertest";

import app from "../../app";
import { verifyIdentity } from "../../clients/identity.client";
import { getProductReportSummaryController } from "../../controllers/product-report.controller";
import { AppError } from "../../utils/app-error";

jest.mock("../../clients/identity.client", () => ({
    verifyIdentity: jest.fn()
}));

jest.mock("../../controllers/product-report.controller", () => ({
    getProductReportSummaryController: jest.fn()
}));

const mockedVerifyIdentity = jest.mocked(verifyIdentity);
const mockedSummary = jest.mocked(
    getProductReportSummaryController
);

const REPORT_PATH = "/api/v1/products/reports/summary";

describe("Product report authorization route", () => {
    beforeEach(() => {
        mockedVerifyIdentity.mockReset();
        mockedSummary.mockClear();
        mockedSummary.mockImplementation(
            async (_request, response) =>
                response.status(200).json({
                    success: true,
                    data: {}
                })
        );
    });

    it("rejects missing tokens before the report handler", async () => {
        const response = await request(app).get(REPORT_PATH);

        expect(response.status).toBe(401);
        expect(mockedSummary).not.toHaveBeenCalled();
    });

    it("rejects invalid or expired tokens before the report handler", async () => {
        mockedVerifyIdentity.mockRejectedValue(
            new AppError("Invalid or expired token", 401)
        );

        const response = await request(app)
            .get(REPORT_PATH)
            .set("Authorization", "Bearer expired-token");

        expect(response.status).toBe(401);
        expect(mockedSummary).not.toHaveBeenCalled();
    });

    it("fails closed when the identity service is unavailable", async () => {
        mockedVerifyIdentity.mockRejectedValue(
            new AppError("Identity service unavailable", 502)
        );

        const response = await request(app)
            .get(REPORT_PATH)
            .set("Authorization", "Bearer valid-token");

        expect(response.status).toBe(502);
        expect(mockedSummary).not.toHaveBeenCalled();
    });

    it("rejects customer access", async () => {
        mockedVerifyIdentity.mockResolvedValue({
            userId: "customer-1",
            role: "CUSTOMER"
        });

        const response = await request(app)
            .get(REPORT_PATH)
            .set("Authorization", "Bearer customer-token");

        expect(response.status).toBe(403);
        expect(mockedSummary).not.toHaveBeenCalled();
    });

    it("allows administrator access", async () => {
        mockedVerifyIdentity.mockResolvedValue({
            userId: "admin-1",
            role: "ADMIN"
        });

        const response = await request(app)
            .get(REPORT_PATH)
            .set("Authorization", "Bearer admin-token");

        expect(response.status).toBe(200);
        expect(mockedSummary).toHaveBeenCalledTimes(1);
    });
});
