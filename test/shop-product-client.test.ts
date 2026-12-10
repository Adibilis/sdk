import type { ShopProductAttributeResponse, ShopProductBookingResponse, ShopProductResponse } from '@adbls/api-types';
import { describe, expect, it, vi } from 'vitest';
import { AdibilisApiError } from '../src/client/errors';
import { createAdibilisClient } from '../src/client/api-client';
import { fetchShopProduct, fetchShopProducts } from '../src/shop/product-client';
import { priceIn, shopImageUrl, vatNoteOf } from '../src/shop/product-image';

const product = {
    id: 12,
    title: 'Example One',
    description: 'The essential myofunctional trainer',
    sku: 'one',
    gtin: '07649994254056',
    prices: [
        { currency: 'CHF', amount: 90 },
        { currency: 'EUR', amount: 95 },
    ],
    mainImagePath: '/api/public/media/product/12/one.webp',
    images: [{ path: '/api/public/media/product/12/one.webp' }],
    available: true,
} as const satisfies ShopProductResponse;

const clientRespondingWith = (status: number, body: unknown) => {
    const fetchMock = vi.fn().mockImplementation(async () =>
        new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
    );
    return { client: createAdibilisClient({ baseUrl: 'https://core.test/', apiKey: 'k', fetch: fetchMock }), fetchMock };
};

describe('fetchShopProducts', () => {
    it('reads the listed catalog with the website key', async () => {
        const { client, fetchMock } = clientRespondingWith(200, [product]);

        await expect(fetchShopProducts(client)).resolves.toEqual([product]);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://core.test/api/shop/product');
        expect((init.headers as Record<string, string>)['X-API-Secret-Key']).toBe('k');
    });

    it('passes the booking of a class and the text attributes through untouched', async () => {
        const booking = {
            type: 'CLASS',
            place: 'ON_SITE',
            durationMin: 60,
            maxParticipants: 12,
            highlights: ['Mats provided'],
            room: { id: 2, name: 'Studio 1', address: 'Seestrasse 1, 8002 Zürich', directions: 'Second floor' },
        } as const satisfies ShopProductBookingResponse;
        const attributes = [{ name: 'Level', value: 'Beginners' }] satisfies ShopProductAttributeResponse[];
        const { client } = clientRespondingWith(200, [{ ...product, booking, attributes }]);
        const [read] = await fetchShopProducts(client);
        expect(read?.booking).toEqual(booking);
        expect(read?.attributes).toEqual(attributes);
    });

    it('passes the course fields of an online and an on-site course through untouched', async () => {
        const online = {
            type: 'CLASS',
            place: 'ONLINE',
            durationMin: 90,
            maxParticipants: 20,
            highlights: ['Recording included'],
            language: 'DE',
            subtitle: 'Live via video call',
            audience: 'Dentists',
            trainerId: 4,
        } as const satisfies ShopProductBookingResponse;
        const onSite = {
            type: 'CLASS',
            place: 'ON_SITE',
            durationMin: 60,
            maxParticipants: 12,
            highlights: ['Mats provided'],
            trainerId: 4,
            room: { id: 2, name: 'Studio 1' },
        } as const satisfies ShopProductBookingResponse;
        const { client } = clientRespondingWith(200, [
            { ...product, booking: online },
            { ...product, booking: onSite },
        ]);
        const [first, second] = await fetchShopProducts(client);
        expect(first?.booking).toEqual(online);
        expect(first?.booking?.room).toBeUndefined();
        expect(second?.booking).toEqual(onSite);
    });

    it('passes the availability core reports through untouched', async () => {
        const { client } = clientRespondingWith(200, [{ ...product, available: false }]);
        expect((await fetchShopProducts(client))[0]?.available).toBe(false);
    });

    it('surfaces satellites being switched off in core as a 403, not an empty shop', async () => {
        const { client } = clientRespondingWith(403, { error: 'SATELLITES_DISABLED' });

        await expect(fetchShopProducts(client)).rejects.toMatchObject({ status: 403 });
        await expect(fetchShopProducts(client)).rejects.toBeInstanceOf(AdibilisApiError);
    });
});

describe('fetchShopProduct', () => {
    it('reads one listed product by id', async () => {
        const { client, fetchMock } = clientRespondingWith(200, product);

        await expect(fetchShopProduct(client, 12)).resolves.toEqual(product);
        expect(fetchMock.mock.calls[0][0]).toBe('https://core.test/api/shop/product/12');
    });

    it('answers 404 for a product that is not listed', async () => {
        const { client } = clientRespondingWith(404, { error: 'SHOP_PRODUCT_NOT_FOUND' });

        await expect(fetchShopProduct(client, 99)).rejects.toMatchObject({ status: 404 });
    });
});

describe('shopImageUrl', () => {
    it('joins core base url and image path with exactly one slash', () => {
        expect(shopImageUrl('https://core.test/', product.mainImagePath)).toBe(
            'https://core.test/api/public/media/product/12/one.webp'
        );
        expect(shopImageUrl('https://core.test', 'api/public/media/product/12/one.webp')).toBe(
            'https://core.test/api/public/media/product/12/one.webp'
        );
    });
});

describe('priceIn', () => {
    it('finds the price for a currency whatever its case', () => {
        expect(priceIn(product.prices, 'eur')).toEqual({ currency: 'EUR', amount: 95 });
        expect(priceIn(product.prices, 'USD')).toBeUndefined();
    });
});

describe('vatNoteOf', () => {
    it('reads BRUTTO as included and NETTO as excluded', () => {
        expect(vatNoteOf({ priceMode: 'BRUTTO', vatExempt: false })).toBe('included');
        expect(vatNoteOf({ priceMode: 'NETTO', vatExempt: false })).toBe('excluded');
    });

    it('says nothing for an exempt product, whatever its price mode', () => {
        expect(vatNoteOf({ priceMode: 'BRUTTO', vatExempt: true })).toBeNull();
        expect(vatNoteOf({ priceMode: 'NETTO', vatExempt: true })).toBeNull();
    });

    it('reads a core without product VAT (fields absent or null) as included', () => {
        expect(vatNoteOf({})).toBe('included');
        expect(vatNoteOf({ priceMode: null, vatExempt: null })).toBe('included');
    });

    it('accepts a ShopProductResponse', () => {
        expect(vatNoteOf(product)).toBe('included');
    });
});

describe('customer session on product calls', () => {
    it('noSessionKeepsTheRequestAsBefore', async () => {
        const { client, fetchMock } = clientRespondingWith(200, [product]);

        await fetchShopProducts(client);
        await fetchShopProducts(client, { customerSession: null });
        await fetchShopProduct(client, 12, {});

        for (const [, init] of fetchMock.mock.calls) {
            expect(init.headers).not.toHaveProperty('X-Customer-Session');
            expect(init.cache).toBeUndefined();
        }
    });

    it('sends the session uncached on the list and on one product', async () => {
        const { client, fetchMock } = clientRespondingWith(200, [product]);

        await fetchShopProducts(client, { customerSession: 'tok-123' });
        await fetchShopProduct(client, 12, { customerSession: 'tok-123' });

        for (const [, init] of fetchMock.mock.calls) {
            expect((init.headers as Record<string, string>)['X-Customer-Session']).toBe('tok-123');
            expect((init.headers as Record<string, string>)['X-API-Secret-Key']).toBe('k');
            expect(init.cache).toBe('no-store');
        }
    });
});
