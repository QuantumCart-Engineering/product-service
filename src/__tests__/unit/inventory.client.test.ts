import {
    fetchInventoryStock
} from "../../clients/inventory.client";
import { AppError } from "../../utils/app-error";

describe("inventory client", () => {
    const originalFetch = global.fetch;

    afterEach(() => {
        global.fetch = originalFetch;
    });

    it("reads available and reserved stock from the public endpoint", async () => {
        global.fetch = jest.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    success: true,
                    data: {
                        available_quantity: 12,
                        reserved_quantity: 3
                    }
                }),
                { status: 200 }
            )
        );

        await expect(
            fetchInventoryStock("product-1")
        ).resolves.toEqual({
            availableQuantity: 12,
            reservedQuantity: 3
        });

        expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining(
                "/api/v1/inventory/public/product-1"
            ),
            expect.objectContaining({
                method: "GET"
            })
        );
    });

    it("returns null when inventory does not exist", async () => {
        global.fetch = jest.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    message: "Inventory not found"
                }),
                { status: 404 }
            )
        );

        await expect(
            fetchInventoryStock("product-1")
        ).resolves.toBeNull();
    });

    // Stock adjustments are owned by Inventory Service.

    it("rejects invalid success responses", async () => {
        global.fetch = jest.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    data: {
                        available_quantity: "8"
                    }
                }),
                { status: 200 }
            )
        );

        await expect(
            fetchInventoryStock("product-1")
        ).rejects.toEqual(
            expect.objectContaining<Partial<AppError>>({
                statusCode: 502
            })
        );
    });

    it("maps network failures to service unavailable", async () => {
        global.fetch = jest
            .fn()
            .mockRejectedValue(
                new Error("connection refused")
            );

        await expect(
            fetchInventoryStock("product-1")
        ).rejects.toEqual(
            expect.objectContaining<Partial<AppError>>({
                statusCode: 503
            })
        );
    });
});
