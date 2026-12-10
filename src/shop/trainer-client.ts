import type { ShopTrainerEntry, ShopTrainerResponse } from '@adbls/api-types';
import { z } from 'zod';
import type { AdibilisClient } from '../client/api-client.js';
import { shopCallHeaders, type ShopCallOptions } from '../subscription/checkout-client.js';

export type Trainer = ShopTrainerResponse;
export type TrainerEntry = ShopTrainerEntry;

const TRAINER_PATH = '/api/shop/trainer';
const IdModel = z.number().int().positive();

/**
 * The published trainers of the shop, as core lists them. `photoUrl` is a path (`/api/public/media/trainer/{id}/{file}`) served
 * without a key: build the image URL with `shopImageUrl`. 404 `SHOP_MODULE_DISABLED` while online booking is off,
 * 403 `SATELLITES_DISABLED`, 429 `TOO_MANY_REQUESTS` per visitor. With `options` the call carries `X-Shop-Client-Ip`;
 * an invalid address rejects the promise with a ZodError before any request is made.
 */
export async function fetchTrainers(client: AdibilisClient, options?: ShopCallOptions): Promise<Trainer[]> {
    if (options === undefined) {
        return client.get<Trainer[]>(TRAINER_PATH);
    }
    return client.get<Trainer[]>(TRAINER_PATH, { headers: shopCallHeaders(options) });
}

/**
 * One published trainer. 404 `CONTACT_NOT_FOUND` for an unknown or unpublished trainer, and the refusals of `fetchTrainers`.
 * With `options` the call carries `X-Shop-Client-Ip`. An `id` that is not a positive integer, or an invalid address, rejects
 * the promise with a ZodError before any request is made.
 */
export async function fetchTrainer(client: AdibilisClient, id: number, options?: ShopCallOptions): Promise<Trainer> {
    const path = `${TRAINER_PATH}/${IdModel.parse(id)}`;
    if (options === undefined) {
        return client.get<Trainer>(path);
    }
    return client.get<Trainer>(path, { headers: shopCallHeaders(options) });
}
