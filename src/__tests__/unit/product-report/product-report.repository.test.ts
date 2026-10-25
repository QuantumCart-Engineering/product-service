import pool from "../../../config/database";

import {
    getProductSummaryRepository
} from "../../../repositories/product-report.repository";

jest.mock(
    "../../../config/database",
    () => ({
        __esModule: true,
        default: {
            execute: jest.fn(),
            query: jest.fn(),
            getConnection: jest.fn()
        }
    })
);

const mockedPool = pool as unknown as {
    execute: jest.Mock;
};

describe("getProductSummaryRepository", () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("maps product and category counts and passes the threshold twice", async () => {
        mockedPool.execute
            .mockResolvedValueOnce([
                [
                    {
                        total_products: "10",
                        active_products: "8",
                        inactive_products: "1",
                        out_of_stock_products: "1",
                        archived_products: "0",
                        active_out_of_stock: "1",
                        active_low_stock: "2",
                        active_in_stock: "5"
                    }
                ],
                []
            ])
            .mockResolvedValueOnce([
                [
                    {
                        total_categories: "3",
                        active_categories: "2"
                    }
                ],
                []
            ]);

        const result =
            await getProductSummaryRepository(7);

        expect(result).toEqual({
            totalProducts: 10,
            activeProducts: 8,
            inactiveProducts: 1,
            outOfStockStatusProducts: 1,
            archivedProducts: 0,
            activeOutOfStock: 1,
            activeLowStock: 2,
            activeInStock: 5,
            lowStockThreshold: 7,
            totalCategories: 3,
            activeCategories: 2
        });

        expect(mockedPool.execute).toHaveBeenNthCalledWith(
            1,
            expect.any(String),
            [7, 7]
        );
    });

    it("falls back to zero when no rows are returned", async () => {
        mockedPool.execute
            .mockResolvedValueOnce([[], []])
            .mockResolvedValueOnce([[], []]);

        const result =
            await getProductSummaryRepository(10);

        expect(result.totalProducts).toBe(0);
        expect(result.activeCategories).toBe(0);
    });
});
