export interface CreateItemDto {
    sku: string;
    name: string;
    description?: string;
    category?: string;
    weightKg?: number;
    volumeM3?: number;
    unitValue?: number;
}

export interface UpdateItemDto {
    name?: string;
    description?: string;
    category?: string;
    weightKg?: number;
    volumeM3?: number;
    unitValue?: number;
    active?: boolean;
}

export interface FindItemsDto {
    sku?: string;
    name?: string;
    category?: string;
    page?: number;
    limit?: number;
}
