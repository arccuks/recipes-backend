import { Shop } from "../enums/Shop";
import { ingredientModel } from "../models/ingredientModel";
import {
    findByIngredient,
    replaceForIngredient,
    type StoredShopProduct,
} from "../models/shopProductPriceModel";
import { barboraAdapter } from "./shops/barboraAdapter";
import { etopAdapter } from "./shops/etopAdapter";
import { rimiAdapter } from "./shops/rimiAdapter";
import type { NormalizedProduct, ShopAdapter } from "./shops/shopAdapter";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const adapters: ShopAdapter[] = [barboraAdapter, etopAdapter, rimiAdapter];

export interface ShopComparison {
    cheapest: StoredShopProduct | null;
    alternatives: StoredShopProduct[];
}

export interface PriceComparisonResult {
    ingredientId: number;
    query: string;
    fetchedAt: Date | null;
    fromCache: boolean;
    bestDeal: StoredShopProduct | null;
    byShop: Record<string, ShopComparison>;
}

const isCacheFresh = (rows: StoredShopProduct[]): boolean => {
    if (rows.length === 0) return false;
    const newest = rows.reduce(
        (max, r) => (r.fetchedAt > max ? r.fetchedAt : max),
        rows[0].fetchedAt,
    );
    return Date.now() - newest.getTime() < CACHE_TTL_MS;
};

const sortByComparativeUnit = (
    a: StoredShopProduct,
    b: StoredShopProduct,
): number => {
    const aVal = a.comparativeUnitPrice ?? Number.POSITIVE_INFINITY;
    const bVal = b.comparativeUnitPrice ?? Number.POSITIVE_INFINITY;
    if (aVal !== bVal) return aVal - bVal;
    return a.price - b.price;
};

const fetchFromAllShops = async (
    query: string,
): Promise<NormalizedProduct[]> => {
    const results = await Promise.allSettled(
        adapters.map((adapter) => adapter.search(query)),
    );

    const products: NormalizedProduct[] = [];
    results.forEach((result, i) => {
        if (result.status === "fulfilled") {
            products.push(...result.value);
        } else {
            console.error(
                `Shop ${adapters[i].shop} search failed:`,
                result.reason,
            );
        }
    });

    return products;
};

const buildComparison = (
    ingredientId: number,
    query: string,
    rows: StoredShopProduct[],
    fromCache: boolean,
): PriceComparisonResult => {
    const byShop: Record<string, ShopComparison> = {};

    for (const shop of Object.values(Shop)) {
        const shopRows = rows
            .filter((r) => r.shop === shop)
            .sort(sortByComparativeUnit);
        byShop[shop] = {
            cheapest: shopRows[0] ?? null,
            alternatives: shopRows.slice(1),
        };
    }

    const bestDeal =
        rows
            .filter((r) => r.comparativeUnitPrice !== null)
            .sort(sortByComparativeUnit)[0] ?? null;

    const fetchedAt = rows.length > 0 ? rows[0].fetchedAt : null;

    return {
        ingredientId,
        query,
        fetchedAt,
        fromCache,
        bestDeal,
        byShop,
    };
};

export const getPriceComparison = async (
    ingredientId: number,
): Promise<PriceComparisonResult | null> => {
    const ingredient = await ingredientModel.getById(ingredientId);
    if (!ingredient) return null;

    const cached = await findByIngredient(ingredientId);
    if (isCacheFresh(cached)) {
        return buildComparison(ingredientId, ingredient.name, cached, true);
    }

    const fetched = await fetchFromAllShops(ingredient.name);
    const stored = await replaceForIngredient(ingredientId, fetched);
    return buildComparison(ingredientId, ingredient.name, stored, false);
};
