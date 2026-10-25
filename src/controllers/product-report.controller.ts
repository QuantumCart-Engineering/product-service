import {
    Request,
    Response
} from "express";

import {
    getProductReportSummaryService
} from "../services/product-report.service";

import {
    parseLowStockThreshold
} from "../utils/product-report";

/**
 * Product Catalogue Summary
 *
 * GET /api/v1/products/reports/summary
 */
export const getProductReportSummaryController =
    async (
        req: Request,
        res: Response
    ) => {
        const lowStockThreshold =
            parseLowStockThreshold(
                req.query.lowStockThreshold
            );

        const data =
            await getProductReportSummaryService(
                lowStockThreshold
            );

        return res.status(200).json({
            success: true,
            data
        });
    };
