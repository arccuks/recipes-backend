import axios from "axios";
import { load } from "cheerio";
import { Shop } from "../../enums/Shop";
import type { NormalizedProduct, ShopAdapter } from "./shopAdapter";

const SEARCH_URL = "https://www.rimi.lv/e-veikals/lv/meklesana";
const PRODUCT_URL_BASE = "https://www.rimi.lv";
const SEARCH_LIMIT = 10;
const TIMEOUT_MS = 8000;
const USER_AGENT =
    "Mozilla/5.0 (compatible; recipes-backend/1.0) AppleWebKit/537.36";

const ID_PREFIX = "product-name-";

const parseNumber = (text: string): number | null => {
    const match = text.match(/(\d+[.,]\d+|\d+)/);
    if (!match) return null;
    const value = parseFloat(match[1].replace(",", "."));
    return Number.isNaN(value) ? null : value;
};

const parseUnitPrice = (
    text: string,
): { price: number | null; unit: string | null } => {
    const match = text.match(/(\d+[.,]\d+|\d+)\s*€\s*\/\s*([^\s<]+)/);
    if (!match) return { price: null, unit: null };
    const price = parseFloat(match[1].replace(",", "."));
    return {
        price: Number.isNaN(price) ? null : price,
        unit: match[2] || null,
    };
};

export const rimiAdapter: ShopAdapter = {
    shop: Shop.RIMI,

    async search(query: string): Promise<NormalizedProduct[]> {
        const { data } = await axios.get<string>(SEARCH_URL, {
            params: { query },
            timeout: TIMEOUT_MS,
            headers: {
                "User-Agent": USER_AGENT,
                Accept: "text/html,application/xhtml+xml",
                "Accept-Language": "lv,en;q=0.8",
            },
            responseType: "text",
        });

        const $ = load(data);
        const results: NormalizedProduct[] = [];

        $(".card__details").each((_, el) => {
            if (results.length >= SEARCH_LIMIT) return false;

            const $details = $(el);
            const $card = $details.parent();

            const $name = $details.find(".card__name").first();
            const idAttr = $name.attr("id") ?? "";
            const externalId = idAttr.startsWith(ID_PREFIX)
                ? idAttr.slice(ID_PREFIX.length)
                : null;
            const title = $name.text().trim();
            if (!externalId || !title) return;

            const priceText = $details
                .find(".card__price .sr-only")
                .first()
                .text();
            const price = parseNumber(priceText);
            if (price === null) return;

            const unitText = $details
                .find(".card__price-per .sr-only")
                .first()
                .text();
            const { price: comparativeUnitPrice, unit: comparativeUnit } =
                parseUnitPrice(unitText);

            const $img = $card.find(".card__image-wrapper img").first();
            const imageUrl =
                $img.attr("data-src") ?? $img.attr("src") ?? null;

            const href = $card
                .find("a[href*='/produkti/'], a[href*='/p/']")
                .first()
                .attr("href");
            const productUrl = href
                ? href.startsWith("http")
                    ? href
                    : `${PRODUCT_URL_BASE}${href}`
                : null;

            results.push({
                shop: Shop.RIMI,
                externalId,
                title,
                brand: null,
                price,
                oldPrice: null,
                currency: "EUR",
                comparativeUnit,
                comparativeUnitPrice,
                imageUrl,
                productUrl,
            });
        });

        return results;
    },
};
