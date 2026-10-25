import {
    getProductSummaryRepository
} from "../repositories/product-report.repository";

export const getProductReportSummaryService =
    async (
        lowStockThreshold: number
    ) => {
        return getProductSummaryRepository(
            lowStockThreshold
        );
    };
