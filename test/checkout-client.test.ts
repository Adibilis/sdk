import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { AdibilisApiError } from '../src/client/errors';
import {
    amountChangedOf,
    checkoutExpiredOf,
    checkoutPaymentInProgressOf,
    getOrderStatus,
    previewCheckout,
    productUnavailableOf,
    startCheckout,
} from '../src/checkout/checkout-client';

const order = {
    externalRef: 'cart-7f3a',
    externalSource: 'example-shop',
    currency: 'CHF',
    priceMode: 'BRUTTO',
    vatTotal: 0.75,
    grandTotal: 10,
    billingPerson: { salutation: 'MS', email: 'jane@example.com', firstname: 'Jane', lastname: 'Doe' },
    lineItems: [{ kind: 'SERVICE', textHtml: '<p>Bouquet</p>', quantity: 1, unitType: 'PIECES', unitPrice: 10, vatRate: 8.1 }],
} as const;

const checkoutResponse = {
    orderId: 1,
    orderNumber: 'OR-2026-0001',
    orderStatus: 'PENDING_PAYMENT',
    clientSecret: 'pi_123_secret_456',
    publishableKey: 'pk_test_abc',
    invoiceId: 'in_123',
    amount: 10,
    currency: 'chf',
};

describe('startCheckout', () => {
    it('refuses a delivery person without a salutation before any request', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };
        const deliveryPerson = { email: 'jo@example.com', firstname: 'Jo', lastname: 'Doe' };

        await expect(
            startCheckout(client, { order: { ...order, deliveryPerson } as unknown as typeof order, returnUrl: 'https://shop.example' })
        ).rejects.toBeInstanceOf(ZodError);
        expect(client.post).not.toHaveBeenCalled();
    });

    it('refuses a billing person without a salutation before any request', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };
        const { salutation: _dropped, ...billingPerson } = order.billingPerson;

        await expect(
            startCheckout(client, { order: { ...order, billingPerson } as unknown as typeof order, returnUrl: 'https://shop.example' })
        ).rejects.toBeInstanceOf(ZodError);
        expect(client.post).not.toHaveBeenCalled();
    });

    it('sends the buyer language', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };
        const billingPerson = { ...order.billingPerson, language: 'FR' } as const;

        await startCheckout(client, { order: { ...order, billingPerson }, returnUrl: 'https://shop.example/checkout/return' });

        expect(client.post.mock.calls[0][1]).toMatchObject({ order: { billingPerson: { language: 'FR' } } });
    });

    it('sends the customer fields as they are', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };
        const billingPerson = { ...order.billingPerson, fields: { profession: 'Dentist' } };

        await startCheckout(client, { order: { ...order, billingPerson }, returnUrl: 'https://shop.example/checkout/return' });

        expect(client.post.mock.calls[0][1]).toMatchObject({ order: { billingPerson: { fields: { profession: 'Dentist' } } } });
    });

    it('posts the validated request to the checkout endpoint', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };

        await expect(startCheckout(client, { order, returnUrl: 'https://shop.example/checkout/return' })).resolves.toEqual(
            checkoutResponse
        );

        expect(client.post).toHaveBeenCalledWith('/api/payment/checkout', {
            order,
            returnUrl: 'https://shop.example/checkout/return',
            preview: false,
        });
    });

    it('passes cancellationUrl through', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };

        await startCheckout(client, { order, returnUrl: 'https://shop.example/checkout/return', cancellationUrl: 'https://kaemo.ch/stornieren' });

        expect(client.post.mock.calls[0][1]).toMatchObject({ cancellationUrl: 'https://kaemo.ch/stornieren' });
    });

    it('sends preview false even when a caller slips preview true in', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };
        const sneaky = { order, returnUrl: 'https://shop.example/r', preview: true } as Parameters<typeof startCheckout>[1];

        await startCheckout(client, sneaky);

        expect(client.post).toHaveBeenCalledWith('/api/payment/checkout', expect.objectContaining({ preview: false }));
    });

    it('rejects an invalid payload before any request is made', async () => {
        const client = { get: vi.fn(), post: vi.fn() };
        const { lineItems: _dropped, ...withoutLines } = order;

        await expect(
            startCheckout(client, { order: withoutLines as unknown as typeof order, returnUrl: 'https://shop.example' })
        ).rejects.toBeInstanceOf(ZodError);
        expect(client.post).not.toHaveBeenCalled();
    });

    it('requires a return url, which is what forces every checkout through the origin allow-list', async () => {
        const client = { get: vi.fn(), post: vi.fn() };

        await expect(startCheckout(client, { order, returnUrl: '' })).rejects.toBeInstanceOf(ZodError);
        expect(client.post).not.toHaveBeenCalled();
    });
});

describe('startCheckout expectedAmount', () => {
    it('sends the amount the shop showed, which a plain request does not carry', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };

        await startCheckout(client, { order, returnUrl: 'https://shop.example/r', expectedAmount: 10.5 });

        expect(client.post).toHaveBeenCalledWith('/api/payment/checkout', {
            order,
            returnUrl: 'https://shop.example/r',
            preview: false,
            expectedAmount: 10.5,
        });
    });
});

describe('previewCheckout', () => {
    it('refuses a billing person without a salutation before any request', async () => {
        const client = { get: vi.fn(), post: vi.fn() };
        const { salutation: _dropped, ...billingPerson } = order.billingPerson;

        await expect(
            previewCheckout(client, { order: { ...order, billingPerson } as unknown as typeof order, returnUrl: 'https://shop.example' })
        ).rejects.toBeInstanceOf(ZodError);
        expect(client.post).not.toHaveBeenCalled();
    });

    const preview = {
        orderId: null,
        orderNumber: null,
        orderStatus: null,
        clientSecret: null,
        invoiceId: null,
        hostedInvoiceUrl: null,
        invoicePdfUrl: null,
        publishableKey: 'pk_test_abc',
        amount: 10,
        taxAmount: 0.75,
        vatRate: 8.1,
        currency: 'chf',
        preview: true,
    };

    it('posts the same body with preview set and returns the totals', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(preview) };

        await expect(previewCheckout(client, { order, returnUrl: 'https://shop.example/r' })).resolves.toEqual(preview);

        expect(client.post).toHaveBeenCalledWith('/api/payment/checkout', {
            order,
            returnUrl: 'https://shop.example/r',
            preview: true,
        });
    });

    it('previews with the customer fields as they are', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(preview) };
        const billingPerson = { ...order.billingPerson, fields: { profession: 'Dentist' } };

        await previewCheckout(client, { order: { ...order, billingPerson }, returnUrl: 'https://shop.example/r' });

        expect(client.post.mock.calls[0][1]).toMatchObject({ order: { billingPerson: { fields: { profession: 'Dentist' } } } });
    });

    it('validates the payload before any request is made', async () => {
        const client = { get: vi.fn(), post: vi.fn() };

        await expect(previewCheckout(client, { order, returnUrl: '' })).rejects.toBeInstanceOf(ZodError);
        expect(client.post).not.toHaveBeenCalled();
    });
});

describe('the discount code, the delivery flag and the customer session', () => {
    const returnUrl = 'https://shop.example/r';

    it('theCodeAndTheDeliveryFlagReachCore', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };
        const lineItems = [...order.lineItems, { kind: 'SERVICE', textHtml: '<p>Delivery</p>', quantity: 1, unitType: 'PIECES', unitPrice: 5, vatRate: 8.1, delivery: true }] as const;

        await startCheckout(client, { order: { ...order, lineItems, discountCode: 'SPRING' }, returnUrl });
        await previewCheckout(client, { order: { ...order, lineItems, discountCode: 'SPRING' }, returnUrl });

        for (const call of client.post.mock.calls) {
            expect(call[1]).toMatchObject({ order: { discountCode: 'SPRING', lineItems: [{}, { delivery: true }] } });
        }
    });

    it('sends the customer session as a header and never caches', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };

        await startCheckout(client, { order, returnUrl }, { customerSession: 'tok_1' });
        await previewCheckout(client, { order, returnUrl }, { customerSession: 'tok_1' });

        for (const call of client.post.mock.calls) {
            expect(call[2]).toEqual({ headers: { 'X-Customer-Session': 'tok_1' }, cache: 'no-store' });
        }
    });

    it.each([[undefined], [null], ['']])('sends a request identical to a guest\'s for the session %s', async (customerSession) => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };

        await startCheckout(client, { order, returnUrl }, { customerSession });

        expect(client.post.mock.calls[0]).toHaveLength(2);
    });

    it('sends the visitor IP as the shop client header, with or without a session', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };

        await startCheckout(client, { order, returnUrl }, { clientIp: '203.0.113.9' });
        await previewCheckout(client, { order, returnUrl }, { clientIp: '203.0.113.9' });
        await previewCheckout(client, { order, returnUrl }, { clientIp: '203.0.113.9', customerSession: 'tok_1' });

        expect(client.post.mock.calls[0]?.[2]).toEqual({ headers: { 'X-Shop-Client-Ip': '203.0.113.9' } });
        expect(client.post.mock.calls[1]?.[2]).toEqual({ headers: { 'X-Shop-Client-Ip': '203.0.113.9' } });
        expect(client.post.mock.calls[2]?.[2]).toEqual({
            headers: { 'X-Shop-Client-Ip': '203.0.113.9', 'X-Customer-Session': 'tok_1' },
            cache: 'no-store',
        });
    });

    it('refuses an IP that is no literal before anything is sent', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };

        await expect(previewCheckout(client, { order, returnUrl }, { clientIp: '1.2.3.4, 5.6.7.8' })).rejects.toBeInstanceOf(ZodError);
        await expect(startCheckout(client, { order, returnUrl }, { clientIp: 'example.com' })).rejects.toBeInstanceOf(ZodError);
        expect(client.post).not.toHaveBeenCalled();
    });

    it('sends the plain two-argument request when neither option is given', async () => {
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(checkoutResponse) };

        await startCheckout(client, { order, returnUrl }, {});
        await previewCheckout(client, { order, returnUrl });

        for (const call of client.post.mock.calls) expect(call).toHaveLength(2);
    });

    it('returns the discount fields of a preview as core sent them', async () => {
        const preview = { orderId: null, publishableKey: 'pk', amount: 8, taxAmount: 0.6, vatRate: 8.1, currency: 'chf', discountTotal: 2, discountCode: 'SPRING', discountCodeRefusal: null, preview: true };
        const client = { get: vi.fn(), post: vi.fn().mockResolvedValue(preview) };

        await expect(previewCheckout(client, { order, returnUrl })).resolves.toMatchObject({ discountTotal: 2, discountCode: 'SPRING', discountCodeRefusal: null });
    });
});

describe('amountChangedOf', () => {
    const refusal = (status: number, errorList: unknown) =>
        new AdibilisApiError(status, { error: 'x', errorList, url: '/api/payment/checkout' }, '/api/payment/checkout');

    it('returns the new amount of a 409 CHECKOUT_AMOUNT_CHANGED', () => {
        expect(amountChangedOf(refusal(409, { CHECKOUT_AMOUNT_CHANGED: ['10.80'] }))).toBe(10.8);
    });

    it.each([
        ['another status', refusal(400, { CHECKOUT_AMOUNT_CHANGED: ['10.80'] })],
        ['another key', refusal(409, { SOMETHING_ELSE: ['10.80'] })],
        ['no param', refusal(409, { CHECKOUT_AMOUNT_CHANGED: [] })],
        ['a non-number param', refusal(409, { CHECKOUT_AMOUNT_CHANGED: ['soon'] })],
        ['a body without errorList', new AdibilisApiError(409, 'conflict', '/p')],
        ['a foreign error', new Error('boom')],
        ['a non-error', null],
    ])('returns null for %s', (_name, error) => {
        expect(amountChangedOf(error)).toBeNull();
    });
});

describe('checkoutExpiredOf', () => {
    const refusal = (status: number, errorList: unknown) =>
        new AdibilisApiError(status, { error: 'x', errorList, url: '/api/payment/checkout' }, '/api/payment/checkout');

    it('is true for a 409 CHECKOUT_EXPIRED', () => {
        expect(checkoutExpiredOf(refusal(409, { CHECKOUT_EXPIRED: [] }))).toBe(true);
    });

    it.each([
        ['another status', refusal(400, { CHECKOUT_EXPIRED: [] })],
        ['another key', refusal(409, { CHECKOUT_AMOUNT_CHANGED: ['1'] })],
        ['a body without errorList', new AdibilisApiError(409, 'conflict', '/p')],
        ['a foreign error', new Error('boom')],
        ['a non-error', null],
    ])('is false for %s', (_name, error) => {
        expect(checkoutExpiredOf(error)).toBe(false);
    });
});

describe('checkoutPaymentInProgressOf', () => {
    const refusal = (status: number, errorList: unknown) =>
        new AdibilisApiError(status, { error: 'x', errorList, url: '/api/payment/checkout' }, '/api/payment/checkout');

    it('is true for a 409 CHECKOUT_PAYMENT_IN_PROGRESS', () => {
        expect(checkoutPaymentInProgressOf(refusal(409, { CHECKOUT_PAYMENT_IN_PROGRESS: [] }))).toBe(true);
    });

    it('is false for CHECKOUT_EXPIRED', () => {
        expect(checkoutPaymentInProgressOf(refusal(409, { CHECKOUT_EXPIRED: [] }))).toBe(false);
    });
});

describe('productUnavailableOf', () => {
    const refusal = (status: number, errorList: unknown) =>
        new AdibilisApiError(status, { error: 'x', errorList, url: '/api/payment/checkout' }, '/api/payment/checkout');

    it('returns the product and country of a 409 SHOP_PRODUCT_NOT_AVAILABLE', () => {
        const error = new AdibilisApiError(409, { errorList: { SHOP_PRODUCT_NOT_AVAILABLE: ['12', 'DE'] } }, '/api/payment/checkout');
        expect(productUnavailableOf(error)).toEqual({ productId: 12, country: 'DE' });
    });

    it('reports no country when core had none to route by', () => {
        expect(productUnavailableOf(refusal(409, { SHOP_PRODUCT_NOT_AVAILABLE: ['12', ''] }))).toEqual({ productId: 12, country: null });
        expect(productUnavailableOf(refusal(409, { SHOP_PRODUCT_NOT_AVAILABLE: ['12'] }))).toEqual({ productId: 12, country: null });
    });

    it.each([
        ['the amount-changed refusal', refusal(409, { CHECKOUT_AMOUNT_CHANGED: ['10.80'] })],
        ['another status', refusal(400, { SHOP_PRODUCT_NOT_AVAILABLE: ['12', 'DE'] })],
        ['a non-numeric id', refusal(409, { SHOP_PRODUCT_NOT_AVAILABLE: ['x', 'DE'] })],
        ['a fractional id', refusal(409, { SHOP_PRODUCT_NOT_AVAILABLE: ['1.5', 'DE'] })],
        ['no param', refusal(409, { SHOP_PRODUCT_NOT_AVAILABLE: [] })],
        ['a body without errorList', new AdibilisApiError(409, 'conflict', '/p')],
        ['a foreign error', new Error('boom')],
        ['a non-error', null],
    ])('is null for %s', (_name, error) => {
        expect(productUnavailableOf(error)).toBeNull();
    });
});

describe('getOrderStatus', () => {
    it('queries by source and reference, both as query parameters', async () => {
        const status = { orderId: 1, orderNumber: 'OR-2026-0001', orderStatus: 'PAID', paymentStatus: 'SUCCEEDED' };
        const client = { get: vi.fn().mockResolvedValue(status), post: vi.fn() };

        await expect(getOrderStatus(client, 'example-shop', 'cart-7f3a')).resolves.toEqual(status);
        expect(client.get).toHaveBeenCalledWith('/api/payment/order?externalSource=example-shop&externalRef=cart-7f3a');
    });

    it('sends the visitor IP when given and nothing extra otherwise', async () => {
        const client = { get: vi.fn().mockResolvedValue({}), post: vi.fn() };

        await getOrderStatus(client, 'example-shop', 'cart-7f3a', { clientIp: '203.0.113.9' });
        await getOrderStatus(client, 'example-shop', 'cart-7f3a', {});

        expect(client.get.mock.calls[0]?.[1]).toEqual({ headers: { 'X-Shop-Client-Ip': '203.0.113.9' } });
        expect(client.get.mock.calls[1]).toHaveLength(1);
    });

    it('refuses an IP that is no literal', async () => {
        const client = { get: vi.fn().mockResolvedValue({}), post: vi.fn() };

        await expect(getOrderStatus(client, 's', 'r', { clientIp: 'nope' })).rejects.toBeInstanceOf(ZodError);
        expect(client.get).not.toHaveBeenCalled();
    });

    it('encodes a reference that would break a path segment', async () => {
        const client = { get: vi.fn().mockResolvedValue({}), post: vi.fn() };

        await getOrderStatus(client, 'example-shop', 'order/2026 #7&x=y');

        const [path] = client.get.mock.calls[0] as [string];
        expect(path).toBe('/api/payment/order?externalSource=example-shop&externalRef=order%2F2026+%237%26x%3Dy');
        expect(new URL(path, 'http://x').searchParams.get('externalRef')).toBe('order/2026 #7&x=y');
    });
});
