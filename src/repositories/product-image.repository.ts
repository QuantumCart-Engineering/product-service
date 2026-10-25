import {
    ResultSetHeader,
    RowDataPacket
} from "mysql2";

import {
    randomUUID
} from "crypto";

import pool from "../config/database";

import {
    createProductImageQuery,
    deleteProductImageQuery,
    findNextProductImagePositionQuery,
    findProductImageByIdQuery,
    findProductImageByFileNameQuery,
    findProductImagesByProductIdQuery
} from "../queries/product-image.queries";

/**
 * Plain application-level product image type.
 *
 * This type is intentionally independent of
 * mysql2's RowDataPacket.
 */
export interface ProductImageRecord {
    id: string;
    product_id: string;
    file_name: string;
    original_name: string | null;
    mime_type: string;
    file_size: number;
    alt_text: string | null;
    position: number;
    created_at: Date;
}

/**
 * Database result type.
 */
export interface ProductImageRow
    extends RowDataPacket,
        ProductImageRecord {}

interface NextPositionRow
    extends RowDataPacket {
    next_position: number;
}

export const createProductImageRepository =
    async (
        productId: string,
        file: {
            fileName: string;
            originalName: string | null;
            mimeType: string;
            fileSize: number;
        },
        altText: string | null,
        position: number
    ): Promise<ProductImageRecord> => {
        const id =
            randomUUID();

        await pool.execute<
            ResultSetHeader
        >(
            createProductImageQuery,
            [
                id,
                productId,
                file.fileName,
                file.originalName,
                file.mimeType,
                file.fileSize,
                altText,
                position
            ]
        );

        return {
            id,
            product_id: productId,
            file_name: file.fileName,
            original_name:
                file.originalName,
            mime_type: file.mimeType,
            file_size: file.fileSize,
            alt_text: altText,
            position,
            created_at: new Date()
        };
    };

export const findProductImagesByProductIdRepository =
    async (
        productId: string
    ): Promise<ProductImageRecord[]> => {
        const [rows] =
            await pool.query<
                ProductImageRow[]
            >(
                findProductImagesByProductIdQuery,
                [productId]
            );

        return rows;
    };

export const findProductImageByIdRepository =
    async (
        productId: string,
        imageId: string
    ): Promise<ProductImageRecord | null> => {
        const [rows] =
            await pool.query<
                ProductImageRow[]
            >(
                findProductImageByIdQuery,
                [imageId, productId]
            );

        return rows[0] ?? null;
    };

export const findProductImageByFileNameRepository =
    async (
        fileName: string
    ): Promise<ProductImageRecord | null> => {
        const [rows] =
            await pool.query<
                ProductImageRow[]
            >(
                findProductImageByFileNameQuery,
                [fileName]
            );

        return rows[0] ?? null;
    };

export const findNextProductImagePositionRepository =
    async (
        productId: string
    ): Promise<number> => {
        const [rows] =
            await pool.query<
                NextPositionRow[]
            >(
                findNextProductImagePositionQuery,
                [productId]
            );

        return Number(
            rows[0]?.next_position ?? 0
        );
    };

export const deleteProductImageRepository =
    async (
        productId: string,
        imageId: string
    ): Promise<void> => {
        await pool.execute<
            ResultSetHeader
        >(
            deleteProductImageQuery,
            [imageId, productId]
        );
    };
