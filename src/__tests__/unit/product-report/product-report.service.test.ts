jest.mock(
    "../../../repositories/product-report.repository"
);

import {
    getProductSummaryRepository
} from "../../../repositories/product-report.repository";

import {
    getProductReportSummaryService
} from "../../../services/product-report.service";

const mockedRepository = jest.mocked(
    getProductSummaryRepository
);

describe("getProductReportSummaryService", () => {

    it("forwards the low stock threshold to the repository", async () => {
        const summary = {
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
        };

        mockedRepository.mockResolvedValue(summary);

        const result =
            await getProductReportSummaryService(7);

        expect(mockedRepository).toHaveBeenCalledWith(7);
        expect(result).toEqual(summary);
    });
});
