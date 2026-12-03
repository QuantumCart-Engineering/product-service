import request from "supertest";

import app from "../../app";
import { verifyIdentity } from "../../clients/identity.client";
import {
    createProductController,
    deleteProductController,
    getProductsController,
    updateProductController
} from "../../controllers/product.controller";
import {
    deleteProductImageController,
    uploadProductImageController
} from "../../controllers/product-image.controller";
import {
    createCategory,
    deleteCategory,
    getCategories,
    updateCategory
} from "../../controllers/category.controller";
import { AppError } from "../../utils/app-error";

jest.mock("../../clients/identity.client", () => ({
    verifyIdentity: jest.fn()
}));

jest.mock("../../middlewares/upload.middleware", () => ({
    uploadProductImage: (
        _request: unknown,
        _response: unknown,
        next: () => void
    ): void => next()
}));

jest.mock("../../controllers/product.controller", () => ({
    createProductController: jest.fn(),
    getProductsController: jest.fn(),
    getProductByIdController: jest.fn(),
    updateProductController: jest.fn(),
    deleteProductController: jest.fn()
}));

jest.mock("../../controllers/product-image.controller", () => ({
    deleteProductImageController: jest.fn(),
    getProductImageFileController: jest.fn(),
    listProductImagesController: jest.fn(),
    uploadProductImageController: jest.fn()
}));

jest.mock("../../controllers/category.controller", () => ({
    createCategory: jest.fn(),
    getCategories: jest.fn(),
    getCategoryById: jest.fn(),
    updateCategory: jest.fn(),
    deleteCategory: jest.fn()
}));

const mockedVerifyIdentity = jest.mocked(verifyIdentity);

const mockController = (
    controller: unknown
): jest.Mock => controller as jest.Mock;

const allControllers = [
    mockController(createProductController),
    mockController(deleteProductController),
    mockController(getProductsController),
    mockController(updateProductController),
    mockController(deleteProductImageController),
    mockController(uploadProductImageController),
    mockController(createCategory),
    mockController(deleteCategory),
    mockController(getCategories),
    mockController(updateCategory)
];

const PRODUCT_ID =
    "11111111-1111-1111-1111-111111111111";
const IMAGE_ID =
    "22222222-2222-2222-2222-222222222222";

const WRITE_ROUTES = [
    {
        method: "post",
        path: "/api/v1/products",
        controller: mockController(createProductController)
    },
    {
        method: "put",
        path: `/api/v1/products/${PRODUCT_ID}`,
        controller: mockController(updateProductController)
    },
    {
        method: "delete",
        path: `/api/v1/products/${PRODUCT_ID}`,
        controller: mockController(deleteProductController)
    },
    {
        method: "post",
        path: `/api/v1/products/${PRODUCT_ID}/images`,
        controller: mockController(uploadProductImageController)
    },
    {
        method: "delete",
        path: `/api/v1/products/${PRODUCT_ID}/images/${IMAGE_ID}`,
        controller: mockController(deleteProductImageController)
    },
    {
        method: "post",
        path: "/api/v1/categories",
        controller: mockController(createCategory)
    },
    {
        method: "put",
        path: `/api/v1/categories/${PRODUCT_ID}`,
        controller: mockController(updateCategory)
    },
    {
        method: "delete",
        path: `/api/v1/categories/${PRODUCT_ID}`,
        controller: mockController(deleteCategory)
    }
] as const;

const sendWrite = (
    method: "post" | "put" | "delete",
    path: string
) => {
    if (method === "post") {
        return request(app).post(path);
    }

    if (method === "put") {
        return request(app).put(path);
    }

    return request(app).delete(path);
};

const allowAdmin = (): void => {
    mockedVerifyIdentity.mockResolvedValue({
        userId: "admin-1",
        role: "ADMIN"
    });
};

const allowCustomer = (): void => {
    mockedVerifyIdentity.mockResolvedValue({
        userId: "customer-1",
        role: "CUSTOMER"
    });
};

describe("Product and category write authorization routes", () => {
    beforeEach(() => {
        mockedVerifyIdentity.mockReset();

        for (const controller of allControllers) {
            controller.mockClear();
            controller.mockImplementation(
                async (_request, response) => {
                    response.status(200).json({
                        success: true,
                        data: {}
                    });
                }
            );
        }
    });

    it.each(WRITE_ROUTES)(
        "rejects unauthenticated $method $path",
        async ({ method, path, controller }) => {
            const response = await sendWrite(method, path);

            expect(response.status).toBe(401);
            expect(controller).not.toHaveBeenCalled();
        }
    );

    it.each(WRITE_ROUTES)(
        "rejects customer $method $path",
        async ({ method, path, controller }) => {
            allowCustomer();

            const response = await sendWrite(
                method,
                path
            ).set("Authorization", "Bearer customer-token");

            expect(response.status).toBe(403);
            expect(controller).not.toHaveBeenCalled();
        }
    );

    it.each(WRITE_ROUTES)(
        "allows administrator $method $path",
        async ({ method, path, controller }) => {
            allowAdmin();

            const response = await sendWrite(
                method,
                path
            ).set("Authorization", "Bearer admin-token");

            expect(response.status).toBe(200);
            expect(controller).toHaveBeenCalledTimes(1);
        }
    );

    it("rejects invalid or expired tokens on product creation", async () => {
        mockedVerifyIdentity.mockRejectedValue(
            new AppError("Invalid or expired token", 401)
        );

        const response = await request(app)
            .post("/api/v1/products")
            .set("Authorization", "Bearer expired-token");

        expect(response.status).toBe(401);
        expect(
            mockController(createProductController)
        ).not.toHaveBeenCalled();
    });

    it("fails closed when identity is unavailable", async () => {
        mockedVerifyIdentity.mockRejectedValue(
            new AppError("Identity service unavailable", 502)
        );

        const response = await request(app)
            .post("/api/v1/products")
            .set("Authorization", "Bearer valid-token");

        expect(response.status).toBe(502);
        expect(
            mockController(createProductController)
        ).not.toHaveBeenCalled();
    });

    it("keeps product and category reads public", async () => {
        const productsResponse = await request(app).get(
            "/api/v1/products"
        );
        const categoriesResponse = await request(app).get(
            "/api/v1/categories"
        );

        expect(productsResponse.status).toBe(200);
        expect(categoriesResponse.status).toBe(200);
        expect(
            mockController(getProductsController)
        ).toHaveBeenCalledTimes(1);
        expect(
            mockController(getCategories)
        ).toHaveBeenCalledTimes(1);
        expect(mockedVerifyIdentity).not.toHaveBeenCalled();
    });
});
