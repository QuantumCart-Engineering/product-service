export const productSummaryQuery = `
    SELECT
        COUNT(*) AS total_products,
        COALESCE(SUM(status = 'ACTIVE'), 0) AS active_products,
        COALESCE(SUM(status = 'INACTIVE'), 0) AS inactive_products,
        COALESCE(SUM(status = 'OUT_OF_STOCK'), 0) AS out_of_stock_products,
        COALESCE(SUM(status = 'ARCHIVED'), 0) AS archived_products,
        COALESCE(SUM(
            status = 'ACTIVE' AND stock_quantity = 0
        ), 0) AS active_out_of_stock,
        COALESCE(SUM(
            status = 'ACTIVE'
            AND stock_quantity > 0
            AND stock_quantity <= ?
        ), 0) AS active_low_stock,
        COALESCE(SUM(
            status = 'ACTIVE' AND stock_quantity > ?
        ), 0) AS active_in_stock
    FROM products
`;

export const categoryCountQuery = `
    SELECT
        COUNT(*) AS total_categories,
        COALESCE(SUM(status = 'ACTIVE'), 0) AS active_categories
    FROM categories
`;
