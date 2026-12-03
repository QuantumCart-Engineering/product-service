import { Router } from "express";

import {
    createProductController,
    getProductsController,
    getProductByIdController,
    updateProductController,
    deleteProductController
} from "../controllers/product.controller";

import {
    deleteProductImageController,
    getProductImageFileController,
    listProductImagesController,
    uploadProductImageController
} from "../controllers/product-image.controller";

import {
    getProductReportSummaryController
} from "../controllers/product-report.controller";

import {
    uploadProductImage
} from "../middlewares/upload.middleware";

import {
    authMiddleware,
    requireAdmin
} from "../middlewares/auth.middleware";

const router = Router();

/**
 * @swagger
 * /api/v1/products:
 *   post:
 *     summary: Create a product
 *     tags: [Products]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateProductRequest'
 *     responses:
 *       201:
 *         description: Product created successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Category not found
 *       409:
 *         description: SKU or product name already exists
 */
router.post(
    "/",
    authMiddleware,
    requireAdmin,
    createProductController
);

/**
 * @swagger
 * /api/v1/products:
 *   get:
 *     summary: Get active products
 *     description: Supports cursor pagination, category filtering and text search.
 *     tags: [Products]
 *     parameters:
 *       - name: cursor
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *         description: Cursor returned by the previous response.
 *       - name: limit
 *         in: query
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *       - name: categoryId
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *       - name: search
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *         description: Searches product name, SKU and description.
 *     responses:
 *       200:
 *         description: Products fetched successfully
 *       400:
 *         description: Invalid query parameters
 *       404:
 *         description: Category not found
 */
router.get("/", getProductsController);

/**
 * @swagger
 * /api/v1/products/reports/summary:
 *   get:
 *     summary: Product catalogue and stock summary (admin)
 *     description: >
 *       Product counts by status plus active low-stock, out-of-stock and
 *       in-stock counts. Unlike the public listing this includes inactive
 *       and archived products.
 *     tags: [Product Reports]
 *     parameters:
 *       - name: lowStockThreshold
 *         in: query
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 10
 *     responses:
 *       200:
 *         description: Summary fetched successfully
 *       400:
 *         description: Invalid threshold
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Administrator role required
 */
router.get(
    "/reports/summary",
    authMiddleware,
    requireAdmin,
    getProductReportSummaryController
);

/**
 * @swagger
 * /api/v1/products/images/{fileName}:
 *   get:
 *     summary: Serve an uploaded product image
 *     tags: [Products]
 *     parameters:
 *       - name: fileName
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Image file
 *       404:
 *         description: Image not found
 */
router.get(
    "/images/:fileName",
    getProductImageFileController
);

/**
 * @swagger
 * /api/v1/products/{id}/images:
 *   post:
 *     summary: Upload a product image
 *     tags: [Products]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *               altText:
 *                 type: string
 *     responses:
 *       201:
 *         description: Image uploaded successfully
 *       400:
 *         description: Invalid or missing image
 *       404:
 *         description: Product not found
 */
router.post(
    "/:id/images",
    authMiddleware,
    requireAdmin,
    uploadProductImage,
    uploadProductImageController
);

/**
 * @swagger
 * /api/v1/products/{id}/images:
 *   get:
 *     summary: List a product's images
 *     tags: [Products]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Images fetched successfully
 *       404:
 *         description: Product not found
 */
router.get(
    "/:id/images",
    listProductImagesController
);

/**
 * @swagger
 * /api/v1/products/{id}/images/{imageId}:
 *   delete:
 *     summary: Delete a product image
 *     tags: [Products]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - name: imageId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Image deleted successfully
 *       404:
 *         description: Product or image not found
 */
router.delete(
    "/:id/images/:imageId",
    authMiddleware,
    requireAdmin,
    deleteProductImageController
);

/**
 * @swagger
 * /api/v1/products/{id}:
 *   get:
 *     summary: Get product by ID
 *     tags: [Products]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Product fetched successfully
 *       404:
 *         description: Product not found
 */
router.get("/:id", getProductByIdController);

/**
 * @swagger
 * /api/v1/products/{id}:
 *   put:
 *     summary: Update a product
 *     tags: [Products]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProductRequest'
 *     responses:
 *       200:
 *         description: Product updated successfully
 *       400:
 *         description: Validation error or inactive category/product
 *       404:
 *         description: Product or category not found
 *       409:
 *         description: SKU or product name already exists
 */
router.put(
    "/:id",
    authMiddleware,
    requireAdmin,
    updateProductController
);

/**
 * @swagger
 * /api/v1/products/{id}:
 *   delete:
 *     summary: Soft delete a product
 *     tags: [Products]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Product deleted successfully
 *       400:
 *         description: Product is already inactive
 *       404:
 *         description: Product not found
 */
router.delete(
    "/:id",
    authMiddleware,
    requireAdmin,
    deleteProductController
);

export default router;