import { createHash, randomUUID } from "crypto";

import { redisCache } from "../cache/redis-cache.service";
import { env } from "../config/env";

export interface ProductListCacheOptions {
    limit: number;
    cursor?: {
        createdAt: string;
        id: string;
    };
    categoryId?: string;
    search?: string;
}

export interface CachedProductList<TProduct> {
    products: TProduct[];
    hasMore: boolean;
}

const VERSION_KEY =
    `${env.redis.keyPrefix}version`;

const buildVersionedKey = (
    version: string,
    suffix: string
): string =>
    `${env.redis.keyPrefix}v:${version}:${suffix}`;

class ProductCacheService {
    async getProduct<TProduct>(
        id: string
    ): Promise<TProduct | null> {
        const version =
            await this.getVersion();

        if (!version) {
            return null;
        }

        return redisCache.getJson<TProduct>(
            buildVersionedKey(
                version,
                `detail:${id}`
            )
        );
    }

    async setProduct(
        product: unknown
    ): Promise<void> {
        if (!product || typeof product !== "object") {
            return;
        }

        const id =
            (product as { id?: unknown }).id;

        if (typeof id !== "string" || !id) {
            return;
        }

        const version =
            await this.getVersion();

        if (!version) {
            return;
        }

        await redisCache.setJson(
            buildVersionedKey(
                version,
                `detail:${id}`
            ),
            product,
            env.redis.productTtlSeconds
        );
    }

    async getProductList<TProduct>(
        options: ProductListCacheOptions
    ): Promise<CachedProductList<TProduct> | null> {
        const version =
            await this.getVersion();

        if (!version) {
            return null;
        }

        return redisCache.getJson<
            CachedProductList<TProduct>
        >(
            buildVersionedKey(
                version,
                `list:${this.hashOptions(options)}`
            )
        );
    }

    async setProductList(
        options: ProductListCacheOptions,
        result: CachedProductList<unknown>
    ): Promise<void> {
        const version =
            await this.getVersion();

        if (!version) {
            return;
        }

        await redisCache.setJson(
            buildVersionedKey(
                version,
                `list:${this.hashOptions(options)}`
            ),
            result,
            env.redis.productListTtlSeconds
        );
    }

    async invalidateAll(): Promise<void> {
        await redisCache.setJson(
            VERSION_KEY,
            randomUUID(),
            env.redis.versionTtlSeconds
        );
    }

    private async getVersion(): Promise<string | null> {
        const existing =
            await redisCache.getJson<string>(
                VERSION_KEY
            );

        if (existing) {
            return existing;
        }

        const version =
            randomUUID();

        await redisCache.setJson(
            VERSION_KEY,
            version,
            env.redis.versionTtlSeconds
        );

        return version;
    }

    private hashOptions(
        options: ProductListCacheOptions
    ): string {
        return createHash("sha1")
            .update(
                JSON.stringify({
                    limit: options.limit,
                    cursor: options.cursor ?? null,
                    categoryId:
                        options.categoryId ?? null,
                    search:
                        options.search ?? null
                })
            )
            .digest("hex");
    }
}

export const productCache =
    new ProductCacheService();
