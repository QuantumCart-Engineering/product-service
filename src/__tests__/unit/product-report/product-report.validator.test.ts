import {
    parseLowStockThreshold
} from "../../../utils/product-report";

describe("parseLowStockThreshold", () => {

    it("defaults to 10 when omitted", () => {
        expect(parseLowStockThreshold(undefined)).toBe(
            10
        );
    });

    it("parses a valid integer", () => {
        expect(parseLowStockThreshold("5")).toBe(5);
        expect(parseLowStockThreshold("0")).toBe(0);
    });

    it("rejects non-integer values", () => {
        expect(() =>
            parseLowStockThreshold("abc")
        ).toThrow();

        expect(() =>
            parseLowStockThreshold("1.5")
        ).toThrow();

        expect(() =>
            parseLowStockThreshold("-1")
        ).toThrow();

        expect(() =>
            parseLowStockThreshold(5 as never)
        ).toThrow();
    });

    it("rejects an excessively large threshold", () => {
        expect(() =>
            parseLowStockThreshold("100001")
        ).toThrow();
    });
});
