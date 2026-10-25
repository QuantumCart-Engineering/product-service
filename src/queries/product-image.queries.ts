export const createProductImageQuery = `
    INSERT INTO product_images (
        id,
        product_id,
        file_name,
        original_name,
        mime_type,
        file_size,
        alt_text,
        position
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`;

export const findProductImagesByProductIdQuery = `
    SELECT
        id,
        product_id,
        file_name,
        original_name,
        mime_type,
        file_size,
        alt_text,
        position,
        created_at
    FROM product_images
    WHERE product_id = ?
    ORDER BY position ASC, created_at ASC
`;

export const findProductImageByIdQuery = `
    SELECT
        id,
        product_id,
        file_name,
        original_name,
        mime_type,
        file_size,
        alt_text,
        position,
        created_at
    FROM product_images
    WHERE id = ?
      AND product_id = ?
    LIMIT 1
`;

export const findProductImageByFileNameQuery = `
    SELECT
        id,
        product_id,
        file_name,
        original_name,
        mime_type,
        file_size,
        alt_text,
        position,
        created_at
    FROM product_images
    WHERE file_name = ?
    LIMIT 1
`;

export const findNextProductImagePositionQuery = `
    SELECT
        COALESCE(MAX(position), -1) + 1 AS next_position
    FROM product_images
    WHERE product_id = ?
`;

export const deleteProductImageQuery = `
    DELETE FROM product_images
    WHERE id = ?
      AND product_id = ?
`;
