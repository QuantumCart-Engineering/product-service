import {
    NextFunction,
    Request,
    Response
} from "express";

import fs from "fs";

import {
    addProductImageService,
    deleteProductImageService,
    getProductImageFileService,
    listProductImagesService
} from "../services/product-image.service";

import {
    AppError
} from "../utils/app-error";

/**
 * Get a route parameter as a string.
 */
const getRouteParam = (
    value: string | string[] | undefined,
    paramName: string
): string => {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        throw new AppError(
            `${paramName} is required`,
            400
        );
    }

    return value;
};

/**
 * Upload Product Image
 *
 * POST /api/v1/products/:id/images
 */
export const uploadProductImageController =
    async (
        req: Request,
        res: Response
    ) => {
        const productId =
            getRouteParam(
                req.params.id,
                "Product ID"
            );

        if (!req.file) {
            throw new AppError(
                "Image file is required",
                400
            );
        }

        const altText =
            typeof req.body?.altText ===
                "string" &&
            req.body.altText.trim() !== ""
                ? req.body.altText.trim()
                : null;

        let image: Awaited<
            ReturnType<
                typeof addProductImageService
            >
        >;

        try {
            image =
                await addProductImageService(
                    productId,
                    {
                        fileName:
                            req.file.filename,
                        originalName:
                            req.file.originalname ??
                            null,
                        mimeType:
                            req.file.mimetype,
                        fileSize:
                            req.file.size
                    },
                    altText
                );
        } catch (error) {
            // The file was already persisted by multer; remove it so a
            // failed association never leaves an orphaned upload behind.
            try {
                await fs.promises.unlink(
                    req.file.path
                );
            } catch {
                // Best effort: ignore cleanup failures (e.g. ENOENT).
            }

            throw error;
        }

        return res.status(201).json({
            success: true,
            message:
                "Image uploaded successfully",
            data: image
        });
    };

/**
 * List Product Images
 *
 * GET /api/v1/products/:id/images
 */
export const listProductImagesController =
    async (
        req: Request,
        res: Response
    ) => {
        const productId =
            getRouteParam(
                req.params.id,
                "Product ID"
            );

        const images =
            await listProductImagesService(
                productId
            );

        return res.status(200).json({
            success: true,
            data: images
        });
    };

/**
 * Delete Product Image
 *
 * DELETE /api/v1/products/:id/images/:imageId
 */
export const deleteProductImageController =
    async (
        req: Request,
        res: Response
    ) => {
        const productId =
            getRouteParam(
                req.params.id,
                "Product ID"
            );

        const imageId =
            getRouteParam(
                req.params.imageId,
                "Image ID"
            );

        const result =
            await deleteProductImageService(
                productId,
                imageId
            );

        return res.status(200).json({
            success: true,
            ...result
        });
    };

/**
 * Serve Product Image
 *
 * GET /api/v1/products/images/:fileName
 */
export const getProductImageFileController =
    (
        req: Request,
        res: Response,
        next: NextFunction
    ) => {
        const fileName =
            getRouteParam(
                req.params.fileName,
                "File name"
            );

        void getProductImageFileService(
            fileName
        )
            .then(({ absolutePath, mimeType }) => {
                res.type(mimeType);

                res.sendFile(
                    absolutePath,
                    (error) => {
                        if (error) {
                            next(
                                new AppError(
                                    "Image not found",
                                    404
                                )
                            );
                        }
                    }
                );
            })
            .catch(next);
    };
