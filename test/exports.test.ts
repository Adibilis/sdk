import { existsSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Guards the architectural boundary declared in package.json: every subpath the export map
 * promises must actually exist in dist after a build. Renaming an entry point without updating
 * the map would otherwise ship a package that cannot be imported at all.
 */
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    exports: Record<string, string | { types: string; default: string }>;
};

describe('export map', () => {
    const targets = Object.entries(pkg.exports).flatMap(([subpath, entry]) =>
        typeof entry === 'string' ? [[subpath, entry] as const] : [
            [subpath, entry.types] as const,
            [subpath, entry.default] as const,
        ]
    );

    it.each(targets)('%s -> %s exists', (_subpath, target) => {
        expect(existsSync(new URL(`../${target}`, import.meta.url))).toBe(true);
    });

    it('keeps the server entry separate from the browser entry', () => {
        expect(pkg.exports['.']).not.toEqual(pkg.exports['./server']);
    });
});

describe('discount types', () => {
    it.each(['dist/client-entry.d.ts', 'dist/server.d.ts'])('%s exports the refusal and duration types', (file) => {
        const declarations = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
        expect(declarations).toMatch(/DiscountCodeRefusal/);
        expect(declarations).toMatch(/DiscountDuration/);
    });
});

describe('order cancellation exports', () => {
    const declarations = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

    it('the server entry exports the calls and the order types', () => {
        const server = declarations('dist/server.d.ts');
        expect(server).toMatch(/getOrderCancellation/);
        expect(server).toMatch(/cancelOrderByToken/);
        expect(server).toMatch(/orderCancellationRefusalOf/);
        expect(server).toMatch(/CustomerOrder\b/);
        expect(server).toMatch(/OrderCancellationRefusal/);
    });

    it('the browser entry exports the types, but not the key-holding call', () => {
        const browser = declarations('dist/client-entry.d.ts');
        expect(browser).toMatch(/CustomerOrder\b/);
        expect(browser).not.toMatch(/cancelOrderByToken/);
    });
});

describe('customer language exports', () => {
    const declarations = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

    it('the server entry exports the profile rule but not the browser one', () => {
        const server = declarations('dist/server.d.ts');
        expect(server).toMatch(/\bcustomerLanguage\b/);
        expect(server).not.toMatch(/browserCustomerLanguage/);
    });

    it('the browser entry exports the browser rule and its sources type', () => {
        const browser = declarations('dist/client-entry.d.ts');
        expect(browser).toMatch(/browserCustomerLanguage/);
        expect(browser).toMatch(/BrowserCustomerLanguageSources/);
    });
});

describe('sign-in exports', () => {
    it('the server entry exports the routes, the request helpers and the email cookie', async () => {
        const server = await import('../dist/server.js');
        expect(typeof server.signInRoutes).toBe('function');
        expect(typeof server.exchangeLoginCode).toBe('function');
        expect(server.LOGIN_CODE_LENGTH).toBe(6);
        expect(typeof server.clientIpOf).toBe('function');
        expect(typeof server.publicOrigin).toBe('function');
        expect(typeof server.customerEmailFromCookies).toBe('function');
        expect(typeof server.expiredSignInCookies).toBe('function');
        expect(server.CUSTOMER_EMAIL_COOKIE).toBe('__Host-adbl_customer_email');
        expect('profileOf' in server).toBe(false);
        expect('percentDecoded' in server).toBe(false);
        const declarations = readFileSync(new URL('../dist/server.d.ts', import.meta.url), 'utf8');
        for (const type of ['SignInCookie', 'SignInPaths', 'SignInRoutes', 'SignInRoutesOptions']) {
            expect(declarations, type).toMatch(new RegExp(`\\b${type}\\b`));
        }
    });

    it('the browser entry exports the notices but not the routes', async () => {
        const browser = await import('../dist/client-entry.js');
        expect(browser.SIGN_IN_NOTICES).toHaveLength(7);
        expect(typeof browser.signInNoticeOf).toBe('function');
        expect('signInRoutes' in browser).toBe(false);
        expect(browser.LOGIN_CODE_LENGTH).toBe(6);
        expect('exchangeLoginCode' in browser).toBe(false);
        expect(readFileSync(new URL('../dist/client-entry.d.ts', import.meta.url), 'utf8')).toMatch(/\bSignInNotice\b/);
    });
});

describe('trainer exports', () => {
    const declarations = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

    it('the server entry exports the calls and the types', () => {
        const server = declarations('dist/server.d.ts');
        expect(server).toMatch(/fetchTrainers/);
        expect(server).toMatch(/fetchTrainer\b/);
        expect(server).toMatch(/\bTrainer\b/);
        expect(server).toMatch(/TrainerEntry/);
    });

    it('the browser entry exports the types, but not the key-holding calls', () => {
        const browser = declarations('dist/client-entry.d.ts');
        expect(browser).toMatch(/\bTrainer\b/);
        expect(browser).toMatch(/TrainerEntry/);
        expect(browser).not.toMatch(/fetchTrainer/);
    });
});

describe('booking date exports', () => {
    const declarations = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

    it('the server entry exports the call and its types', () => {
        const server = declarations('dist/server.d.ts');
        expect(server).toMatch(/fetchBookingDates/);
        expect(server).toMatch(/BookingDate\b/);
        expect(server).toMatch(/BookingDateQuery/);
        expect(server).toMatch(/BookingRefusalCode/);
    });

    it('the browser entry exports the types, but not the key-holding call', () => {
        const browser = declarations('dist/client-entry.d.ts');
        expect(browser).toMatch(/BookingDate\b/);
        expect(browser).toMatch(/BookingDateQuery/);
        expect(browser).not.toMatch(/fetchBookingDates/);
    });
});

describe('product booking exports', () => {
    const declarations = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

    it.each(['dist/server.d.ts', 'dist/client-entry.d.ts'])('%s exports the booking, room and attribute types', (file) => {
        const entry = declarations(file);
        expect(entry).toMatch(/ShopProductBookingResponse/);
        expect(entry).toMatch(/ShopProductAttributeResponse/);
        expect(entry).toMatch(/ShopRoomResponse/);
        expect(entry).toMatch(/BookingPlace/);
    });
});
