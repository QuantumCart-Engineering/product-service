import multer from "multer";
import fs from "fs";
import path from "path";

import {
    randomUUID
} from "crypto";

import { env } from "../config/env";

import { AppError } from "../utils/app-error";

import type {
    RequestHandler
} from "express";

/**
 * Supported image formats mapped to the file extension used on disk.
 * Deriving the extension from the (validated) MIME type avoids trusting
 * the client-supplied file name.
 */
const IMAGE_EXTENSIONS: Record<
    string,
    string
> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp"
};

const storage =
    multer.diskStorage({
        destination: (
            _req,
            _file,
            callback
        ) => {
            try {
                fs.mkdirSync(
                    env.uploads.dir,
                    {
                        recursive: true
                    }
                );

                callback(
                    null,
                    env.uploads.dir
                );
            } catch (error) {
                callback(
                    error as Error,
                    env.uploads.dir
                );
            }
        },

        filename: (
            _req,
            file,
            callback
        ) => {
            const extension =
                IMAGE_EXTENSIONS[
                    file.mimetype
                ] ??
                path.extname(
                    file.originalname
                ).toLowerCase();

            callback(
                null,
                `${randomUUID()}${extension}`
            );
        }
    });

const uploader = multer({
    storage,

    limits: {
        fileSize:
            env.uploads.maxFileSizeBytes,
        files: 1
    },

    fileFilter: (
        _req,
        file,
        callback
    ) => {
        if (
            !Object.prototype.hasOwnProperty.call(
                IMAGE_EXTENSIONS,
                file.mimetype
            )
        ) {
            callback(
                new AppError(
                    "Only PNG, JPEG and WebP images are allowed",
                    400
                )
            );

            return;
        }

        callback(null, true);
    }
});

/**
 * Parse a single `image` multipart field and translate multer failures
 * into application errors handled by the global error middleware.
 */
export const uploadProductImage: RequestHandler = (
    req,
    res,
    next
) => {
    uploader.single("image")(
        req,
        res,
        (error: unknown) => {
            if (!error) {
                next();

                return;
            }

            if (
                error instanceof
                multer.MulterError
            ) {
                if (
                    error.code ===
                    "LIMIT_FILE_SIZE"
                ) {
                    next(
                        new AppError(
                            `Image must be at most ${Math.floor(
                                env.uploads
                                    .maxFileSizeBytes /
                                    (1024 * 1024)
                            )} MB`,
                            400
                        )
                    );

                    return;
                }

                next(
                    new AppError(
                        "Invalid image upload",
                        400
                    )
                );

                return;
            }

            next(error);
        }
    );
};
