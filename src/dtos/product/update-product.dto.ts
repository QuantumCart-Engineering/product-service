export interface UpdateProductDto {
    name?: string;
    slug?: string;
    description?: string;
    price?: number;
    sku?: string;
    categoryIds?: string[];
}