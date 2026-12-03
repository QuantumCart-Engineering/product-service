import {
    CreateProductDto
} from "../dtos/product/create-product.dto";

import {
    UpdateProductDto
} from "../dtos/product/update-product.dto";

import {
    AppError
} from "../utils/app-error";

import {
    isEffectivelyEmptyDescription,
    sanitizeProductDescription
} from "../utils/rich-text";

import {
    createProductRepository,
    deleteProductRepository,
    findProductByIdRepository,
    findProductBySkuRepository,
    findProductBySlugRepository,
    getActiveProductsByCursorRepository,
    getActiveProductsRepository,
    getProductsByCategoryAndCursorRepository,
    getProductsByCategoryRepository,
    searchProductsByCursorRepository,
    searchProductsRepository,
    updateProductRepository,
    ProductCursor,
    ProductRecord,
    ProductWithCategories
} from "../repositories/product.repository";

import {
    findCategoryById
} from "../repositories/category.repository";

import {
    toProductImageResponse
} from "./product-image.service";

import {
    findProductImagesByProductIdRepository
} from "../repositories/product-image.repository";

import {
    productCache
} from "./product-cache.service";

import {
    fetchInventoryStock,
    InventoryStock
} from "../clients/inventory.client";

type ProductWithImageResponses =
    Omit<ProductWithCategories, "images"> & {
        images: ReturnType<
            typeof toProductImageResponse
        >[];
        stock_unavailable?: boolean;
    };

const attachImagesToProducts = async (products: any[]) => {
    return Promise.all(
        products.map(async (product) => {
            try {
                const images = await findProductImagesByProductIdRepository(product.id);
                return {
                    ...product,
                    images: (images ?? []).map(toProductImageResponse)
                };
            } catch {
                return {
                    ...product,
                    images: []
                };
            }
        })
    );
};

const applyStock = <
    T extends { stock_quantity: number }
>(
    product: T,
    stock: InventoryStock | null
): T & { stock_unavailable?: boolean } => {
    if (!stock) {
        return {
            ...product,
            stock_quantity: 0,
            stock_unavailable: true
        };
    }

    return {
        ...product,
        stock_quantity:
            stock.availableQuantity
    };
};

const attachInventoryStock = async (
    products: ProductWithImageResponses[]
): Promise<ProductWithImageResponses[]> => {
    return Promise.all(
        products.map(async (product) => {
            try {
                const stock =
                    await fetchInventoryStock(
                        product.id
                    );

                return applyStock(
                    product,
                    stock
                );
            } catch {
                return applyStock(
                    product,
                    null
                );
            }
        })
    );
};


/**
 * Create Product
 */
export const createProductService =
    async (
        data: CreateProductDto
    ) => {
        const sku =
            data.sku.trim();

        /*
         * Check duplicate SKU
         */
        const existingSku =
            await findProductBySkuRepository(
                sku
            );

        if (existingSku) {
            throw new AppError(
                "Product with this SKU already exists",
                409
            );
        }

        /*
         * Generate slug from product name
         */
        const slug =
            data.name
                .trim()
                .toLowerCase()
                .replace(
                    /[^a-z0-9]+/g,
                    "-"
                )
                .replace(
                    /^-+|-+$/g,
                    ""
                );

        /*
         * Check duplicate slug
         */
        const existingSlug =
            await findProductBySlugRepository(
                slug
            );

        if (existingSlug) {
            throw new AppError(
                "Product with this name already exists",
                409
            );
        }

        /*
         * Validate all categories
         */
        for (
            const categoryId of data.categoryIds
        ) {
            const categoryRows =
                await findCategoryById(
                    categoryId
                );

            const category =
                categoryRows[0];

            if (!category) {
                throw new AppError(
                    `Category ${categoryId} does not exist`,
                    404
                );
            }

            if (
                category.status !==
                "ACTIVE"
            ) {
                throw new AppError(
                    `Category ${categoryId} is inactive`,
                    400
                );
            }
        }

        const sanitizedDescription =
            data.description !== undefined
                ? sanitizeProductDescription(data.description)
                : undefined;

        const product =
            await createProductRepository(
                {
                    ...data,
                    description:
                        sanitizedDescription !== undefined &&
                        !isEffectivelyEmptyDescription(sanitizedDescription)
                            ? sanitizedDescription
                            : undefined
                },
                slug
            );

        await productCache.invalidateAll();

        return product;
    };

/**
 * Get Product By ID
 */
export const getProductByIdService =
    async (
        id: string
    ) => {
        const cachedProduct =
            await productCache.getProduct<
                ProductWithImageResponses
            >(id);

        if (cachedProduct) {
            const [enriched] =
                await attachInventoryStock(
                    [cachedProduct]
                );

            return enriched;
        }

        const product =
            await findProductByIdRepository(
                id
            );

        if (!product) {
            throw new AppError(
                "Product not found",
                404
            );
        }

        const response = {
            ...product,
            images: (
                product.images ?? []
            ).map(
                toProductImageResponse
            )
        };

        await productCache.setProduct(
            response
        );

        const [enriched] =
            await attachInventoryStock(
                [response]
            );

        return enriched;
    };

/**
 * Get Products
 *
 * Supports:
 * - normal listing
 * - cursor pagination
 * - category filtering
 * - search
 */
const getProductsFromSource =
    async (
        options: {
            limit: number;
            cursor?: ProductCursor;
            categoryId?: string;
            search?: string;
        }
    ) => {
        const {
            limit,
            cursor,
            categoryId,
            search
        } = options;

        /*
         * Validate category if provided
         */
        if (categoryId) {
            const categoryRows =
                await findCategoryById(
                    categoryId
                );

            const category =
                categoryRows[0];

            if (!category) {
                throw new AppError(
                    "Category not found",
                    404
                );
            }

            if (
                category.status !==
                "ACTIVE"
            ) {
                throw new AppError(
                    "Category is inactive",
                    400
                );
            }
        }

        /*
         * Search + Cursor
         */
        if (
            search &&
            cursor
        ) {
            const products =
                await searchProductsByCursorRepository(
                    search.trim(),
                    cursor,
                    limit
                );

            return {
                products: await attachImagesToProducts(products),
                hasMore:
                    products.length ===
                    limit
            };
        }

        /*
         * Search without Cursor
         */
        if (search) {
            const products =
                await searchProductsRepository(
                    search.trim(),
                    limit
                );

            return {
                products: await attachImagesToProducts(products),
                hasMore:
                    products.length ===
                    limit
            };
        }

        /*
         * Category + Cursor
         */
        if (
            categoryId &&
            cursor
        ) {
            const products =
                await getProductsByCategoryAndCursorRepository(
                    categoryId,
                    cursor,
                    limit
                );

            return {
                products: await attachImagesToProducts(products),
                hasMore:
                    products.length ===
                    limit
            };
        }

        /*
         * Category without Cursor
         */
        if (categoryId) {
            const products =
                await getProductsByCategoryRepository(
                    categoryId,
                    limit
                );

            return {
                products: await attachImagesToProducts(products),
                hasMore:
                    products.length ===
                    limit
            };
        }

        /*
         * Cursor pagination
         */
        if (cursor) {
            const products =
                await getActiveProductsByCursorRepository(
                    cursor,
                    limit
                );

            return {
                products: await attachImagesToProducts(products),
                hasMore:
                    products.length ===
                    limit
            };
        }

        /*
         * Normal listing
         */
        const products =
            await getActiveProductsRepository(
                limit
            );

        return {
            products: await attachImagesToProducts(products),
            hasMore:
                products.length ===
                limit
        };
    };

export const getProductsService =
    async (
        options: {
            limit: number;
            cursor?: ProductCursor;
            categoryId?: string;
            search?: string;
        }
    ) => {
        const cachedResult =
            await productCache.getProductList<
                ProductWithImageResponses
            >(options);

        if (cachedResult) {
            return {
                ...cachedResult,
                products:
                    await attachInventoryStock(
                        cachedResult.products
                    )
            };
        }

        const result =
            await getProductsFromSource(
                options
            );

        await productCache.setProductList(
            options,
            result
        );

        return {
            ...result,
            products:
                await attachInventoryStock(
                    result.products
                )
        };
    };

/**
 * Update Product
 */
export const updateProductService =
    async (
        id: string,
        data: UpdateProductDto
    ) => {
        const existingProduct =
            await findProductByIdRepository(
                id
            );

        if (!existingProduct) {
            throw new AppError(
                "Product not found",
                404
            );
        }

        if (
            existingProduct.status !==
            "ACTIVE"
        ) {
            throw new AppError(
                "Product is inactive",
                400
            );
        }

        /*
         * Check duplicate SKU
         */
        if (data.sku) {
            const existingSku =
                await findProductBySkuRepository(
                    data.sku.trim()
                );

            if (
                existingSku &&
                existingSku.id !== id
            ) {
                throw new AppError(
                    "Product with this SKU already exists",
                    409
                );
            }
        }

        /*
         * Generate and validate new slug
         * when product name changes.
         */
        if (data.name) {
            const newSlug =
                data.name
                    .trim()
                    .toLowerCase()
                    .replace(
                        /[^a-z0-9]+/g,
                        "-"
                    )
                    .replace(
                        /^-+|-+$/g,
                        ""
                    );

            const existingSlug =
                await findProductBySlugRepository(
                    newSlug
                );

            if (
                existingSlug &&
                existingSlug.id !== id
            ) {
                throw new AppError(
                    "Product with this name already exists",
                    409
                );
            }

            data = {
                ...data,
                slug: newSlug
            };
        }

        /*
         * Validate updated categories
         */
        if (
            data.categoryIds !==
            undefined
        ) {
            for (
                const categoryId of data.categoryIds
            ) {
                const categoryRows =
                    await findCategoryById(
                        categoryId
                    );

                const category =
                    categoryRows[0];

                if (!category) {
                    throw new AppError(
                        `Category ${categoryId} does not exist`,
                        404
                    );
                }

                if (
                    category.status !==
                    "ACTIVE"
                ) {
                    throw new AppError(
                        `Category ${categoryId} is inactive`,
                        400
                    );
                }
            }
        }

        /*
         * Convert ProductWithCategories
         * into the plain ProductRecord expected
         * by the repository.
         */
        const existingProductRecord:
            ProductRecord = {
                id:
                    existingProduct.id,

                name:
                    existingProduct.name,

                slug:
                    existingProduct.slug,

                description:
                    existingProduct.description,

                price:
                    existingProduct.price,

                sku:
                    existingProduct.sku,

                stock_quantity:
                    existingProduct.stock_quantity,

                status:
                    existingProduct.status,

                created_at:
                    existingProduct.created_at,

                updated_at:
                    existingProduct.updated_at
            };

        const {
            // legacy field - inventory is source of truth
            stockQuantity: _ignoredStockQuantity,
            ...productData
        } = data as UpdateProductDto & { stockQuantity?: number };

        if (productData.description !== undefined) {
            const sanitized = sanitizeProductDescription(productData.description);
            productData.description = isEffectivelyEmptyDescription(sanitized)
                ? undefined
                : sanitized;
        }

        const product =
            await updateProductRepository(
                id,
                productData,
                existingProductRecord
            );

        let stock:
            InventoryStock | null = null;

        try {
            stock =
                await fetchInventoryStock(id);
        } catch { }

        await productCache.invalidateAll();

        return applyStock(
            product,
            stock
        );
    };

/**
 * Delete Product
 *
 * Uses soft delete.
 */
export const deleteProductService =
    async (
        id: string
    ) => {
        const product =
            await findProductByIdRepository(
                id
            );

        if (!product) {
            throw new AppError(
                "Product not found",
                404
            );
        }

        if (
            product.status !==
            "ACTIVE"
        ) {
            throw new AppError(
                "Product is already inactive",
                400
            );
        }

        await deleteProductRepository(
            id
        );

        await productCache.invalidateAll();

        return {
            message:
                "Product deleted successfully"
        };
    };