import fs from "fs";
import path from "path";

import { env } from "../config/env";

import { AppError } from "../utils/app-error";

import {
    findProductByIdRepository
} from "../repositories/product.repository";

import {
    createProductImageRepository,
    deleteProductImageRepository,
    findNextProductImagePositionRepository,
    findProductImageByIdRepository,
    findProductImageByFileNameRepository,
    findProductImagesByProductIdRepository,
    ProductImageRecord
} from "../repositories/product-image.repository";

import {
    productCache
} from "./product-cache.service";

/**
 * Public URL prefix under which uploaded images are served. It lives under
 * the product route prefix so the existing gateway routing (public GET,
 * authenticated writes) applies without any gateway change.
 */
export const PRODUCT_IMAGE_URL_PREFIX =
    "/api/v1/products/images";

const buildImageUrl = (
    fileName: string
): string =>
    `${PRODUCT_IMAGE_URL_PREFIX}/${fileName}`;

export const toProductImageResponse = (
    image: ProductImageRecord
) => ({
    id: image.id,
    productId: image.product_id,
    fileName: image.file_name,
    originalName: image.original_name,
    mimeType: image.mime_type,
    fileSize: image.file_size,
    altText: image.alt_text,
    position: image.position,
    url: buildImageUrl(image.file_name),
    createdAt: image.created_at
});

const ensureProductExists = async (
    productId: string
): Promise<void> => {
    const product =
        await findProductByIdRepository(
            productId
        );

    if (!product) {
        throw new AppError(
            "Product not found",
            404
        );
    }
};

/**
 * Add an image to a product.
 */
export const addProductImageService =
    async (
        productId: string,
        file: {
            fileName: string;
            originalName: string | null;
            mimeType: string;
            fileSize: number;
        },
        altText: string | null
    ) => {
        await ensureProductExists(
            productId
        );

        const position =
            await findNextProductImagePositionRepository(
                productId
            );

        const image =
            await createProductImageRepository(
                productId,
                file,
                altText,
                position
            );

        await productCache.invalidateAll();

        return toProductImageResponse(
            image
        );
    };

/**
 * List a product's images.
 */
export const listProductImagesService =
    async (
        productId: string
    ) => {
        await ensureProductExists(
            productId
        );

        const images =
            await findProductImagesByProductIdRepository(
                productId
            );

        return images.map(
            toProductImageResponse
        );
    };

/**
 * Delete a product's image (metadata row + stored file).
 */
export const deleteProductImageService =
    async (
        productId: string,
        imageId: string
    ) => {
        await ensureProductExists(
            productId
        );

        const image =
            await findProductImageByIdRepository(
                productId,
                imageId
            );

        if (!image) {
            throw new AppError(
                "Image not found",
                404
            );
        }

        await deleteProductImageRepository(
            productId,
            imageId
        );

        await productCache.invalidateAll();

        try {
            await fs.promises.unlink(
                path.join(
                    env.uploads.dir,
                    image.file_name
                )
            );
        } catch (error) {
            const code =
                (error as NodeJS.ErrnoException)
                    .code;

            if (code !== "ENOENT") {
                console.error(
                    "Failed to remove product image file:",
                    error
                );
            }
        }

        return {
            message:
                "Image deleted successfully"
        };
    };

const FILE_NAME_PATTERN =
    /^[A-Za-z0-9._-]+$/;

/**
 * Resolve a stored image file for serving.
 */
export const getProductImageFileService =
    async (
        fileName: string
    ) => {
        if (
            !FILE_NAME_PATTERN.test(
                fileName
            )
        ) {
            throw new AppError(
                "Image not found",
                404
            );
        }

        const image =
            await findProductImageByFileNameRepository(
                fileName
            );

        if (!image) {
            throw new AppError(
                "Image not found",
                404
            );
        }

        return {
            absolutePath:
                path.join(
                    env.uploads.dir,
                    image.file_name
                ),
            mimeType: image.mime_type
        };
    };
