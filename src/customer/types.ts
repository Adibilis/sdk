import type {
    CancellationCause,
    CheckoutRequest,
    CustomerOrderLineResponse,
    CustomerOrderResponse,
    CustomerRefundResponse,
    CustomerTransactionResponse,
    OrderStatus,
    PaymentStatus,
    PropertyEnquiryRequest,
    PropertyLeadRequest,
    RefundStatus,
    Salutation,
    SubscriptionCheckoutRequest,
} from '@adbls/api-types';
import type {
    BillingInterval,
    CustomerAddressResponse,
    CustomerDeliveryResponse,
    CustomerPaymentMethodResponse,
    CustomerPaymentMethodSetupResponse,
    CustomerPaymentMethodUpdateResponse,
    CustomerPaymentRetry,
    CustomerPlanResponse,
    CustomerProfileResponse,
    CustomerSubscriptionDetailResponse,
    CustomerSubscriptionDiscount,
    CustomerSubscriptionResponse,
    CustomerTransactionKind,
    FulfillmentType,
    ScheduleDefinition,
    SchedulePattern,
    SubscriptionDeliverySkipReason,
    SubscriptionDeliveryStatus,
    SubscriptionStatus,
} from '../subscription/wire.js';

export type {
    CustomerSubscriptionDiscount,
    CustomerPaymentRetry,
    CustomerTransactionKind,
    FulfillmentType,
    SubscriptionDeliverySkipReason,
    SubscriptionDeliveryStatus,
} from '../subscription/wire.js';

/** The signed-in customer as core knows them; never an id. */
export interface CustomerProfile {
    firstname: string | null;
    lastname: string | null;
    email: string;
    salutation: Salutation | null;
    /** Two upper-case letters, or `null` without one. */
    country: string | null;
    /** The customer's own field values by technical name; `{}` without any. */
    fields: Record<string, string>;
}

/** One page of a portal list, as core pages it (`number` is zero-based). */
export interface CustomerPage<T> {
    content: T[];
    number: number;
    size: number;
    totalPages: number;
    totalElements: number;
}

/*
 * Dates. `LocalDate` fields are plain `YYYY-MM-DD` strings in core's time zone, with no time and no zone: `nextBillingAt`,
 * `nextDeliveryAt`, `pausedUntil`, `startDate` (rows and detail) and a delivery's `dueDate`. Show or compare them as strings;
 * never `new Date('2026-11-03')`, which parses as UTC midnight and shows the day before west of Greenwich. Every other date
 * field (`currentPeriodStart`, `currentPeriodEnd`, `cancelledAt`, a transaction's `date`, `periodStart`, `periodEnd`,
 * `expiresAt`) is an instant: an ISO-8601 timestamp that `new Date(…)` reads correctly.
 */

/**
 * A row of the customer's subscriptions: the ones they pay for, newest first. `amount` is per billing period. */
export interface CustomerSubscription {
    id: number;
    number: string;
    status: SubscriptionStatus;
    dynamic: boolean;
    /** `null` on a dynamic ("Subscribe this order") subscription. */
    planTitle: string | null;
    configurationText: string;
    amount: number;
    currency: string;
    billingInterval: BillingInterval;
    billingIntervalCount: number;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    nextDeliveryAt: string | null;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    nextBillingAt: string | null;
    cancelAtPeriodEnd: boolean;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    pausedUntil: string | null;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    startDate: string | null;
    /** What the customer's own discount takes off this subscription, or `null` without one. Core's figures — never recompute them. */
    discount: CustomerSubscriptionDiscount | null;
}

export interface CustomerPlan {
    id: number;
    title: string;
    description: string | null;
}

/** Who receives the deliveries, as entered. */
export interface CustomerAddress {
    salutation: Salutation | null;
    firstname: string | null;
    lastname: string | null;
    street: string | null;
    postalCode: string | null;
    city: string | null;
    country: string | null;
}

export interface CustomerDelivery {
    id: number;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    dueDate: string;
    status: SubscriptionDeliveryStatus;
    /** Who skipped a `SKIPPED` delivery: the customer, the shop (`OWNER`) or a pause; `null` otherwise. */
    skipReason: SubscriptionDeliverySkipReason | null;
    /** Whether the customer may skip it now — show the skip button only where this is `true`. */
    skippable: boolean;
}

/** The card (or other method) on file; card fields are `null` for another method. */
export interface CustomerPaymentMethod {
    type: string;
    brand: string | null;
    last4: string | null;
    expMonth: number | null;
    expYear: number | null;
}

export interface CustomerSubscriptionDetail {
    id: number;
    number: string;
    status: SubscriptionStatus;
    dynamic: boolean;
    plan: CustomerPlan | null;
    /** What a schedule change must fit: the plan's definition, or the dynamic settings'. */
    scheduleDefinition: ScheduleDefinition | null;
    schedule: SchedulePattern;
    /** The JSON your checkout sent, as core stored it (`configurationObjectOf` parses it). */
    configuration: string | null;
    configurationText: string;
    /** Per delivery, on a dynamic subscription only. */
    unitAmount: number | null;
    /** Per billing period. */
    amount: number;
    currency: string;
    billingInterval: BillingInterval;
    billingIntervalCount: number;
    fulfillmentType: FulfillmentType | null;
    leadTimeDays: number;
    deliveryPerson: CustomerAddress | null;
    /** An instant (ISO-8601 timestamp). */
    currentPeriodStart: string | null;
    /** An instant (ISO-8601 timestamp). */
    currentPeriodEnd: string | null;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    nextBillingAt: string | null;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    nextDeliveryAt: string | null;
    cancelAtPeriodEnd: boolean;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    pausedUntil: string | null;
    /** A date (`YYYY-MM-DD`), not an instant: do not pass it to `new Date`. */
    startDate: string | null;
    /** An instant (ISO-8601 timestamp). */
    cancelledAt: string | null;
    /** What the customer's own discount takes off this subscription, or `null` without one. Core's figures — never recompute them. */
    discount: CustomerSubscriptionDiscount | null;
    upcomingDeliveries: CustomerDelivery[];
    /** Read live from Stripe, best effort: `null` when Stripe could not be read, and on a cancelled subscription. */
    paymentMethod: CustomerPaymentMethod | null;
}

/** The SetupIntent for the browser's Payment Element: confirm it with `stripe.confirmSetup`. */
export interface CustomerPaymentMethodSetup {
    clientSecret: string;
    publishableKey: string;
}

export interface CustomerPaymentMethodUpdate {
    paymentMethod: CustomerPaymentMethod;
    /**
     * `NOT_NEEDED`: nothing was owed. `PAID`: Stripe accepted the overdue charge (the status follows within moments).
     * `PROCESSING`: the charge is still being processed. `UNCONFIRMED`: core could not confirm the outcome.
     * `DECLINED`: the overdue charge failed; the new card stays on file and `hostedInvoiceUrl` lets the customer pay there.
     */
    retry: CustomerPaymentRetry;
    /** Present only when Stripe has an invoice page to offer: always `null` for `NOT_NEEDED`, `PAID` and `PROCESSING`, and `null` for `DECLINED` and `UNCONFIRMED` without one — then show no link. */
    hostedInvoiceUrl: string | null;
}

/** One charge: a paid subscription period (`reference` = subscription number) or a paid one-time order (order number). `date` is when it was paid. */
export interface CustomerTransaction {
    kind: CustomerTransactionKind;
    /** An instant (ISO-8601 timestamp). */
    date: string;
    reference: string;
    subscriptionId: number | null;
    /** An instant (ISO-8601 timestamp). */
    periodStart: string | null;
    /** An instant (ISO-8601 timestamp). */
    periodEnd: string | null;
    amount: number;
    currency: string;
    /**
     * Core's own sales invoice for this charge: pass it to `invoicePdf`. `null` while core has none for the row (or it is a draft
     * or in the trash) — then show no download.
     */
    invoiceId: number | null;
    /** The invoice's number, as printed on it and in the PDF's file name; `null` exactly when `invoiceId` is. */
    invoiceNumber: string | null;
    /** The order behind an `ORDER` row, to open it with `getOrder`; `null` for a subscription period. */
    orderId: number | null;
    /** How the refund of a cancelled order stands; `null` when nothing was refunded. */
    refundStatus: RefundStatus | null;
    /** An instant (ISO-8601 timestamp); `null` until the refund went through. */
    refundedAt: string | null;
}

/**
 * One of the customer's invoices as a PDF, for a route of the shop to hand to the browser:
 * `new Response(pdf.body, { headers: pdf.headers })`.
 */
export interface CustomerInvoicePdf {
    /** The PDF as core streams it. It can be read once: pass it on, or `await new Response(pdf.body).arrayBuffer()` for the bytes. */
    body: ReadableStream<Uint8Array>;
    contentType: 'application/pdf';
    /** `<invoiceNumber>.pdf`, from core's `Content-Disposition`. */
    filename: string;
    /**
     * The headers to answer the browser with: `Content-Type`, core's `Content-Disposition` (inline, with the file name),
     * `Cache-Control: private, no-store`, `Content-Security-Policy: default-src 'none'` and `X-Content-Type-Options: nosniff`.
     */
    headers: Record<string, string>;
}

export type { CancellationCause, OrderStatus, PaymentStatus, RefundStatus } from '@adbls/api-types';

/** One line of an order, as the order page shows it. */
export interface CustomerOrderLine {
    productId: number | null;
    productTitle: string | null;
    quantity: number;
    externalRef: string | null;
    textHtml: string | null;
}

/** What became of the money after a cancel. `FAILED` means core could not refund; the studio settles it by hand. */
export interface OrderRefund {
    status: RefundStatus;
    amount: number | null;
    currency: string | null;
    refundedAt: string | null;
}

/** An order as core shows it behind the cancellation link and in the portal. Dates are instants (ISO-8601 timestamps). */
export interface CustomerOrder {
    orderId: number;
    orderNumber: string;
    orderStatus: OrderStatus;
    orderedAt: string;
    cancelledAt: string | null;
    cancellationCause: CancellationCause | null;
    grandTotal: number;
    currency: string;
    lines: CustomerOrderLine[];
    paymentStatus: PaymentStatus | null;
    refund: OrderRefund;
    invoiceId: number | null;
    invoiceNumber: string | null;
    /** The cancelling deadline: the earliest among the lines, `null` when no line has one. */
    cancellableUntil: string | null;
}

export type SameKeys<A, B> = [Exclude<keyof A, keyof B> | Exclude<keyof B, keyof A>] extends [never] ? true : false;
export type Holds<T extends true> = T;

// Each SDK type names exactly core's fields: a field core adds, drops or renames fails this build, not a shop at run time.
type MatchesCore = [
    Holds<SameKeys<CustomerProfile, CustomerProfileResponse>>,
    Holds<SameKeys<CustomerSubscription, CustomerSubscriptionResponse>>,
    Holds<SameKeys<CustomerPlan, CustomerPlanResponse>>,
    Holds<SameKeys<CustomerAddress, CustomerAddressResponse>>,
    Holds<SameKeys<CustomerDelivery, CustomerDeliveryResponse>>,
    Holds<SameKeys<CustomerPaymentMethod, CustomerPaymentMethodResponse>>,
    Holds<SameKeys<CustomerSubscriptionDetail, CustomerSubscriptionDetailResponse>>,
    Holds<SameKeys<CustomerPaymentMethodSetup, CustomerPaymentMethodSetupResponse>>,
    Holds<SameKeys<CustomerPaymentMethodUpdate, CustomerPaymentMethodUpdateResponse>>,
    Holds<SameKeys<CustomerTransaction, CustomerTransactionResponse>>,
    Holds<SameKeys<CustomerOrder, CustomerOrderResponse>>,
    Holds<SameKeys<CustomerOrderLine, CustomerOrderLineResponse>>,
    Holds<SameKeys<OrderRefund, CustomerRefundResponse>>,
];

type Accepts<Field, Value> = [Value] extends [NonNullable<Field>] ? true : false;
type Requires<T, K extends keyof T> = undefined extends T[K] ? false : true;

// The checkout and property requests take every Anrede: a core release that narrows one of them fails this build.
type CarriesSalutation = [
    Holds<Accepts<NonNullable<CheckoutRequest['order']['billingPerson']>['salutation'], Salutation>>,
    Holds<Accepts<NonNullable<CheckoutRequest['order']['deliveryPerson']>['salutation'], Salutation>>,
    Holds<Accepts<PropertyEnquiryRequest['salutation'], Salutation>>,
    Holds<Accepts<PropertyLeadRequest['contact']['salutation'], Salutation>>,
];

// Core requires the Anrede on every person it takes: a core release that makes one optional again fails this build.
type RequiresSalutation = [
    Holds<Requires<NonNullable<CheckoutRequest['order']['billingPerson']>, 'salutation'>>,
    Holds<Requires<NonNullable<CheckoutRequest['order']['deliveryPerson']>, 'salutation'>>,
    Holds<Requires<NonNullable<SubscriptionCheckoutRequest['billingPerson']>, 'salutation'>>,
    Holds<Requires<NonNullable<SubscriptionCheckoutRequest['deliveryPerson']>, 'salutation'>>,
    Holds<Requires<PropertyEnquiryRequest, 'salutation'>>,
    Holds<Requires<PropertyLeadRequest['contact'], 'salutation'>>,
];
