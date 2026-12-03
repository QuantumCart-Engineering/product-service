import { createClient, RedisClientType } from "redis";

import { env } from "../config/env";

class RedisCacheService {
    private client: RedisClientType | null = null;
    private connectPromise: Promise<RedisClientType | null> | null = null;
    private connectRetryAt = 0;
    private lastErrorLogAt = 0;

    get enabled(): boolean {
        return env.redis.enabled;
    }

    async connect(): Promise<void> {
        await this.getClient();
    }

    async getJson<T>(key: string): Promise<T | null> {
        const client = await this.getClient();

        if (!client) {
            return null;
        }

        try {
            const value = await client.get(key);

            return value === null
                ? null
                : (JSON.parse(value) as T);
        } catch (error) {
            this.logError("Redis read failed", error);
            return null;
        }
    }

    async setJson(
        key: string,
        value: unknown,
        ttlSeconds: number
    ): Promise<void> {
        const client = await this.getClient();

        if (!client) {
            return;
        }

        try {
            await client.set(
                key,
                JSON.stringify(value),
                {
                    EX: Math.max(1, ttlSeconds)
                }
            );
        } catch (error) {
            this.logError("Redis write failed", error);
        }
    }

    async delete(key: string): Promise<void> {
        const client = await this.getClient();

        if (!client) {
            return;
        }

        try {
            await client.del(key);
        } catch (error) {
            this.logError("Redis delete failed", error);
        }
    }

    async close(): Promise<void> {
        const client = this.client;

        this.client = null;
        this.connectPromise = null;

        if (!client) {
            return;
        }

        try {
            if (client.isOpen) {
                await client.quit();
            }
        } catch (error) {
            this.logError("Redis shutdown failed", error);

            try {
                await client.disconnect();
            } catch {
                // The client is already closed.
            }
        }
    }

    private async getClient(): Promise<RedisClientType | null> {
        if (!this.enabled) {
            return null;
        }

        if (Date.now() < this.connectRetryAt) {
            return null;
        }

        if (this.client?.isReady) {
            return this.client;
        }

        if (this.client) {
            const staleClient = this.client;
            this.client = null;

            try {
                await staleClient.disconnect();
            } catch {
                // The stale client is no longer usable.
            }
        }

        if (this.connectPromise) {
            return this.connectPromise;
        }

        this.connectPromise = this.createClient();

        try {
            return await this.connectPromise;
        } finally {
            this.connectPromise = null;
        }
    }

    private async createClient(): Promise<RedisClientType | null> {
        const client = createClient({
            socket: {
                host: env.redis.host,
                port: env.redis.port,
                connectTimeout: env.redis.connectTimeoutMs,
                reconnectStrategy: (retries) => {
                    if (retries >= 2) {
                        return new Error(
                            "Redis reconnect limit reached"
                        );
                    }

                    return Math.min(100 * (retries + 1), 1000);
                }
            },
            password: env.redis.password,
            database: env.redis.database
        });

        client.on("error", (error) => {
            this.logError("Redis client error", error);
        });

        client.on("end", () => {
            if (this.client === client) {
                this.client = null;
            }
        });

        try {
            await client.connect();
            this.client = client;
            this.connectRetryAt = 0;

            console.log(
                `Redis cache connected at ${env.redis.host}:${env.redis.port}`
            );

            return client;
        } catch (error) {
            this.connectRetryAt =
                Date.now() + 30000;

            this.logError(
                "Redis unavailable; continuing without cache",
                error
            );

            try {
                await client.disconnect();
            } catch {
                // The failed client is already closed.
            }

            return null;
        }
    }

    private logError(message: string, error: unknown): void {
        const now = Date.now();

        if (now - this.lastErrorLogAt < 30000) {
            return;
        }

        this.lastErrorLogAt = now;

        console.warn(message, error);
    }
}

export const redisCache = new RedisCacheService();
