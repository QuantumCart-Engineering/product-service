import {
    RowDataPacket
} from "mysql2";

import pool from "../config/database";

import {
    productSummaryQuery,
    categoryCountQuery
} from "../queries/product-report.queries";

export interface ProductReportSummary {
    totalProducts: number;
    activeProducts: number;
    inactiveProducts: number;
    outOfStockStatusProducts: number;
    archivedProducts: number;
    activeOutOfStock: number;
    activeLowStock: number;
    activeInStock: number;
    lowStockThreshold: number;
    totalCategories: number;
    activeCategories: number;
}

interface ProductSummaryRow
    extends RowDataPacket {

    total_products: number | string;

    active_products: number | string;

    inactive_products: number | string;

    out_of_stock_products: number | string;

    archived_products: number | string;

    active_out_of_stock: number | string;

    active_low_stock: number | string;

    active_in_stock: number | string;
}

interface CategoryCountRow
    extends RowDataPacket {

    total_categories: number | string;

    active_categories: number | string;
}

export const getProductSummaryRepository =
    async (
        lowStockThreshold: number
    ): Promise<ProductReportSummary> => {

        const [productRows, categoryRows] =
            await Promise.all([
                pool.execute<ProductSummaryRow[]>(
                    productSummaryQuery,
                    [
                        lowStockThreshold,
                        lowStockThreshold
                    ]
                ),
                pool.execute<CategoryCountRow[]>(
                    categoryCountQuery
                )
            ]);

        const summary = productRows[0][0];
        const categories = categoryRows[0][0];

        return {
            totalProducts: Number(
                summary?.total_products ?? 0
            ),

            activeProducts: Number(
                summary?.active_products ?? 0
            ),

            inactiveProducts: Number(
                summary?.inactive_products ?? 0
            ),

            outOfStockStatusProducts: Number(
                summary?.out_of_stock_products ?? 0
            ),

            archivedProducts: Number(
                summary?.archived_products ?? 0
            ),

            activeOutOfStock: Number(
                summary?.active_out_of_stock ?? 0
            ),

            activeLowStock: Number(
                summary?.active_low_stock ?? 0
            ),

            activeInStock: Number(
                summary?.active_in_stock ?? 0
            ),

            lowStockThreshold,

            totalCategories: Number(
                categories?.total_categories ?? 0
            ),

            activeCategories: Number(
                categories?.active_categories ?? 0
            )
        };
    };
