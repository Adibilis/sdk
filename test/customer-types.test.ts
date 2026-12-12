import { describe, expect, it } from 'vitest';
import { LOGIN_CODE_LENGTH } from '../src/customer/login-code';
import type { CustomerSubscription, CustomerSubscriptionDetail, CustomerSubscriptionDiscount } from '../src/customer/types';
import {
    CustomerCodeSessionRequestModel,
    CustomerConfigurationRequestModel,
    CustomerDeliveryPersonChangeRequestModel,
    CustomerLoginLinkRequestModel,
    CustomerPaymentMethodRequestModel,
} from '../src/subscription/wire';

const person = {
    salutation: 'MS',
    firstname: 'Clara',
    lastname: 'Gift',
    address: { street: 'Seestrasse 1', postalCode: '8002', city: 'Zürich', country: 'CH' },
};

describe('portal request models (copies of core generator output)', () => {
    it('accept a delivery person as core caps it', () => {
        expect(CustomerDeliveryPersonChangeRequestModel.safeParse({ deliveryPerson: person }).success).toBe(true);
    });

    it.each([
        ['a three-letter country', { ...person, address: { ...person.address, country: 'CHE' } }],
        ['a first name over 100 characters', { ...person, firstname: 'x'.repeat(101) }],
        ['no address', { ...person, address: undefined }],
        ['no salutation', { ...person, salutation: undefined }],
        ['a null salutation', { ...person, salutation: null }],
    ])('refuse %s', (_name, deliveryPerson) => {
        expect(CustomerDeliveryPersonChangeRequestModel.safeParse({ deliveryPerson }).success).toBe(false);
    });

    it("take only Stripe's SetupIntent id", () => {
        expect(CustomerPaymentMethodRequestModel.safeParse({ setupIntentId: 'seti_1QabcDEF' }).success).toBe(true);
        for (const bad of ['pm_123', 'seti_', 'seti_1_secret_abc', 'seti_../../v1/customers', `seti_${'a'.repeat(251)}`]) {
            expect(CustomerPaymentMethodRequestModel.safeParse({ setupIntentId: bad }).success, bad).toBe(false);
        }
    });

    it('require the configuration text and cap the configuration', () => {
        expect(CustomerConfigurationRequestModel.safeParse({ configurationText: ' ' }).success).toBe(false);
        expect(CustomerConfigurationRequestModel.safeParse({ configuration: 'x'.repeat(8193), configurationText: 'Red' }).success).toBe(false);
        expect(CustomerConfigurationRequestModel.safeParse({ configurationText: 'Red' }).success).toBe(true);
    });

    it('know only the four mail languages', () => {
        const link = { email: 'jane@example.com', returnUrl: 'https://shop.example/account/callback' };
        expect(CustomerLoginLinkRequestModel.safeParse({ ...link, language: 'DE' }).success).toBe(true);
        expect(CustomerLoginLinkRequestModel.safeParse({ ...link, language: 'de' }).success).toBe(false);
        expect(CustomerLoginLinkRequestModel.safeParse({ ...link, language: 'ES' }).success).toBe(false);
    });
});

describe('the portal discount', () => {
    it('is a typed field of the row and the detail, null without a discount', () => {
        const discount: CustomerSubscriptionDiscount = { name: 'Spring', percent: 20, duration: 'REPEATING', months: 3, active: true, endsAt: '2027-02-01T00:00:00Z' };
        const row: Pick<CustomerSubscription, 'discount'> = { discount };
        const detail: Pick<CustomerSubscriptionDetail, 'discount'> = { discount: null };

        expect(row.discount?.months).toBe(3);
        expect(detail.discount).toBeNull();
    });
});

describe('the sign-in code request model (copy of core generator output)', () => {
    it.each([
        [LOGIN_CODE_LENGTH, true],
        [LOGIN_CODE_LENGTH - 1, false],
        [LOGIN_CODE_LENGTH + 1, false],
    ])('a code of %i digits is accepted: %s', (digits, accepted) => {
        expect(CustomerCodeSessionRequestModel.safeParse({ email: 'jane@example.com', code: '1'.repeat(digits) }).success).toBe(accepted);
    });
});
