import prisma from "../config/prisma";
import { Shop } from "../enums/Shop";
import type { NormalizedProduct } from "../services/shops/shopAdapter";

export interface StoredShopProduct {
    id: number;
    ingredientId: number;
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
    fetchedAt: Date;
}

type PrismaRow = {
    id: number;
    ingredientId: number;
    shop: string;
    externalId: string;
    title: string;
    brand: string | null;
    price: unknown;
    oldPrice: unknown;
    currency: string;
    comparativeUnit: string | null;
    comparativeUnitPrice: unknown;
    imageUrl: string | null;
    productUrl: string | null;
    fetchedAt: Date;
};

const decimalToNumber = (value: unknown): number | null => {
    if (value === null || value === undefined) return null;
    return Number(value);
};

const toStored = (row: PrismaRow): StoredShopProduct => ({
    id: row.id,
    ingredientId: row.ingredientId,
    shop: row.shop as Shop,
    externalId: row.externalId,
    title: row.title,
    brand: row.brand,
    price: decimalToNumber(row.price) ?? 0,
    oldPrice: decimalToNumber(row.oldPrice),
    currency: row.currency,
    comparativeUnit: row.comparativeUnit,
    comparativeUnitPrice: decimalToNumber(row.comparativeUnitPrice),
    imageUrl: row.imageUrl,
    productUrl: row.productUrl,
    fetchedAt: row.fetchedAt,
});

export const findByIngredient = async (
    ingredientId: number,
): Promise<StoredShopProduct[]> => {
    const rows = await prisma.shopProductPrices.findMany({
        where: { ingredientId },
    });
    return rows.map((r) => toStored(r as unknown as PrismaRow));
};

export const replaceForIngredient = async (
    ingredientId: number,
    products: NormalizedProduct[],
): Promise<StoredShopProduct[]> => {
    const fetchedAt = new Date();

    return prisma.$transaction(async (tx) => {
        await tx.shopProductPrices.deleteMany({ where: { ingredientId } });

        if (products.length > 0) {
            await tx.shopProductPrices.createMany({
                data: products.map((p) => ({
                    ingredientId,
                    shop: p.shop,
                    externalId: p.externalId,
                    title: p.title,
                    brand: p.brand,
                    price: p.price,
                    oldPrice: p.oldPrice,
                    currency: p.currency,
                    comparativeUnit: p.comparativeUnit,
                    comparativeUnitPrice: p.comparativeUnitPrice,
                    imageUrl: p.imageUrl,
                    productUrl: p.productUrl,
                    fetchedAt,
                })),
            });
        }

        const rows = await tx.shopProductPrices.findMany({
            where: { ingredientId },
        });
        return rows.map((r) => toStored(r as unknown as PrismaRow));
    });
};
