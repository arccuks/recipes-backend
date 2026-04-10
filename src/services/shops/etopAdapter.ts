import axios from "axios";
import { Shop } from "../../enums/Shop";
import type { NormalizedProduct, ShopAdapter } from "./shopAdapter";

const BASE_URL = "https://etop.lv/v1/Products/GetPromotionProducts";
const PRODUCT_URL_PREFIX = "https://etop.lv/lv/produkts/";
const PAGE_SIZE = 10;
const TIMEOUT_MS = 8000;

interface EtopProduct {
    id: string;
    code?: string;
    name: string;
    brand?: string | null;
    price: number;
    discountedPrice: number;
    regPriceMax?: number;
    unitPrice?: number;
    discountedUnitPrice?: number;
    netoWeight?: number;
    normalImageUrl?: string;
    largeImageUrl?: string;
}

interface EtopResponse {
    list?: EtopProduct[];
}

// etop does not expose a comparative unit label. Derive "kg" when
// discountedUnitPrice matches price / netoWeight within tolerance. All food
// products observed so far are weight-based. Returns null when the relation
// fails, which excludes the product from cross-shop unit comparison.
const deriveComparativeUnit = (
    price: number,
    comparativeUnitPrice: number | null,
    netoWeight: number | undefined,
): string | null => {
    if (!comparativeUnitPrice || !netoWeight || netoWeight <= 0) return null;
    const expected = price / netoWeight;
    const tolerance = Math.max(expected * 0.05, 0.01);
    return Math.abs(expected - comparativeUnitPrice) <= tolerance ? "kg" : null;
};

export const etopAdapter: ShopAdapter = {
    shop: Shop.ETOP,

    async search(query: string): Promise<NormalizedProduct[]> {
        const { data } = await axios.post<EtopResponse>(
            BASE_URL,
            { filter: query, page: 1, pageSize: PAGE_SIZE },
            { timeout: TIMEOUT_MS },
        );

        const products = data.list ?? [];
        return products.map((p) => {
            const price = p.discountedPrice ?? p.price;
            const comparativeUnitPrice =
                p.discountedUnitPrice ?? p.unitPrice ?? null;
            const oldPrice =
                p.regPriceMax && p.regPriceMax > price ? p.regPriceMax : null;

            return {
                shop: Shop.ETOP,
                externalId: p.id,
                title: p.name,
                brand: p.brand ?? null,
                price,
                oldPrice,
                currency: "EUR",
                comparativeUnit: deriveComparativeUnit(
                    price,
                    comparativeUnitPrice,
                    p.netoWeight,
                ),
                comparativeUnitPrice,
                imageUrl: p.normalImageUrl ?? p.largeImageUrl ?? null,
                productUrl: p.code ? `${PRODUCT_URL_PREFIX}${p.code}` : null,
            };
        });
    },
};
