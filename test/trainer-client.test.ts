import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { AdibilisApiError } from '../src/client/errors';
import { createAdibilisClient } from '../src/client/api-client';
import { fetchTrainer, fetchTrainers } from '../src/shop/trainer-client';

const trainer = {
    id: 7,
    displayName: 'Dr. Anna Muster',
    firstname: 'Anna',
    title: 'Dr.',
    photoUrl: '/api/public/media/trainer/7/anna.webp',
    headline: 'Myofunctional therapist',
    about: 'Twenty years of practice',
    location: 'Zürich',
    cvHighlights: [{ title: 'Diploma', description: 'University of Zürich' }, { title: 'Author' }],
    involvement: ['Board member'],
    practiceName: 'Praxis Muster',
    practiceAddress: 'Seestrasse 1, 8002 Zürich',
    publicEmail: 'anna@example.test',
    website: 'https://example.test',
    productIds: [12, 13],
    languages: ['DE', 'EN'],
};

const clientRespondingWith = (status: number, body: unknown) => {
    const fetchMock = vi.fn().mockImplementation(async () =>
        new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
    );
    return { client: createAdibilisClient({ baseUrl: 'https://core.test/', apiKey: 'k', fetch: fetchMock }), fetchMock };
};

const headersOf = (init: RequestInit) => init.headers as Record<string, string>;

describe('fetchTrainers', () => {
    it('reads the published trainers with the website key and no visitor header', async () => {
        const { client, fetchMock } = clientRespondingWith(200, [trainer]);

        await expect(fetchTrainers(client)).resolves.toEqual([trainer]);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://core.test/api/shop/trainer');
        expect(headersOf(init)['X-API-Secret-Key']).toBe('k');
        expect(headersOf(init)['X-Shop-Client-Ip']).toBeUndefined();
    });

    it('carries the visitor address when options are given', async () => {
        const { client, fetchMock } = clientRespondingWith(200, []);

        await expect(fetchTrainers(client, { clientIp: '203.0.113.7' })).resolves.toEqual([]);

        expect(headersOf(fetchMock.mock.calls[0][1])['X-Shop-Client-Ip']).toBe('203.0.113.7');
    });

    it('rejects an invalid visitor address before any request', async () => {
        const { client, fetchMock } = clientRespondingWith(200, []);

        await expect(fetchTrainers(client, { clientIp: 'not an address' })).rejects.toBeInstanceOf(ZodError);
        expect(fetchMock).not.toHaveBeenCalled();
    });
});

describe('fetchTrainer', () => {
    it('reads one trainer with every field', async () => {
        const { client, fetchMock } = clientRespondingWith(200, trainer);

        await expect(fetchTrainer(client, 7)).resolves.toEqual(trainer);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://core.test/api/shop/trainer/7');
        expect(headersOf(init)['X-API-Secret-Key']).toBe('k');
        expect(headersOf(init)['X-Shop-Client-Ip']).toBeUndefined();
    });

    it('carries the visitor address when options are given', async () => {
        const { client, fetchMock } = clientRespondingWith(200, trainer);

        await fetchTrainer(client, 7, { clientIp: '203.0.113.7' });

        expect(headersOf(fetchMock.mock.calls[0][1])['X-Shop-Client-Ip']).toBe('203.0.113.7');
    });

    it('surfaces an unknown or unpublished trainer as a 404 error', async () => {
        const { client } = clientRespondingWith(404, { error: 'Not Found', errorList: { CONTACT_NOT_FOUND: [] } });

        const failure = await fetchTrainer(client, 99).catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(AdibilisApiError);
        expect((failure as AdibilisApiError).status).toBe(404);
        expect((failure as AdibilisApiError).body).toMatchObject({ errorList: { CONTACT_NOT_FOUND: [] } });
    });

    it.each([0, -1, 1.5])('rejects the id %s before any request', async (id) => {
        const { client, fetchMock } = clientRespondingWith(200, trainer);

        await expect(fetchTrainer(client, id)).rejects.toBeInstanceOf(ZodError);
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
