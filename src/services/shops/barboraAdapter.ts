import axios from "axios";
import { Shop } from "../../enums/Shop";
import type { NormalizedProduct, ShopAdapter } from "./shopAdapter";

const BASE_URL = "https://barbora.lv/api/eshop/v1/constructor/autocomplete";
const PRODUCT_URL_PREFIX = "https://barbora.lv/produkti/";
const SEARCH_LIMIT = 10;
const TIMEOUT_MS = 8000;

interface BarboraPromotion {
    oldPrice?: number;
}

interface BarboraProduct {
    id: string;
    title: string;
    brand_name?: string;
    price: number;
    retail_price?: number;
    comparative_unit?: string;
    comparative_unit_price?: number;
    image?: string;
    big_image?: string;
    Url?: string;
    promotion?: BarboraPromotion | null;
}

interface BarboraResponse {
    products?: BarboraProduct[];
}

export const barboraAdapter: ShopAdapter = {
    shop: Shop.BARBORA,

    async search(query: string): Promise<NormalizedProduct[]> {
        const { data } = await axios.get<BarboraResponse>(BASE_URL, {
            params: {
                "request.limit": SEARCH_LIMIT,
                "request.searchText": query,
            },
            timeout: TIMEOUT_MS,
        });

        const products = data.products ?? [];
        return products.map((p) => ({
            shop: Shop.BARBORA,
            externalId: p.id,
            title: p.title,
            brand: p.brand_name ?? null,
            price: p.price,
            oldPrice: p.promotion?.oldPrice ?? p.retail_price ?? null,
            currency: "EUR",
            comparativeUnit: p.comparative_unit ?? null,
            comparativeUnitPrice: p.comparative_unit_price ?? null,
            imageUrl: p.big_image ?? p.image ?? null,
            productUrl: p.Url ? `${PRODUCT_URL_PREFIX}${p.Url}` : null,
        }));
    },
};
