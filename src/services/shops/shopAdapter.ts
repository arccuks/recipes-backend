import { Shop } from "../../enums/Shop";

export interface NormalizedProduct {
    shop: Shop;
    externalId: string;
    title: string;
    brand: string | null;
    price: number;
    oldPrice: number | null;
    currency: string;
    comparativeUnit: string | null;
    comparativeUnitPrice: number | null;
    imageUrl: string | null;
    productUrl: string | null;
}

export interface ShopAdapter {
    shop: Shop;
    search(query: string): Promise<NormalizedProduct[]>;
}
