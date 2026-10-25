CREATE TABLE IF NOT EXISTS product_images (
    id CHAR(36) NOT NULL,

    product_id CHAR(36) NOT NULL,

    file_name VARCHAR(255) NOT NULL,

    original_name VARCHAR(255) NULL,

    mime_type VARCHAR(100) NOT NULL,

    file_size INT UNSIGNED NOT NULL,

    alt_text VARCHAR(255) NULL,

    position INT UNSIGNED NOT NULL DEFAULT 0,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    UNIQUE KEY uk_product_images_file_name (
        file_name
    ),

    INDEX idx_product_images_product (
        product_id,
        position
    ),

    CONSTRAINT fk_product_images_product
        FOREIGN KEY (product_id)
        REFERENCES products (id)
        ON DELETE CASCADE
);
