/**
 * The `error` query parameter the sign-in routes redirect with; the login and continue pages render one message per code.
 * `CUSTOMER_LOGIN_CODE_INVALID`: the code is wrong or no longer valid; the page says to use the link in the latest mail or to ask
 * for a new mail. `CODE_UNAVAILABLE`: no code can be taken right now; the page says to use the link in the mail or to ask for a
 * new mail.
 */
export type SignInNotice =
    | 'EMAIL_INVALID'
    | 'TOO_MANY_REQUESTS'
    | 'CUSTOMER_LOGIN_TOKEN_INVALID'
    | 'CUSTOMER_SESSION_INVALID'
    | 'SIGN_IN_UNAVAILABLE'
    | 'CUSTOMER_LOGIN_CODE_INVALID'
    | 'CODE_UNAVAILABLE';

export const SIGN_IN_NOTICES: readonly SignInNotice[] = [
    'EMAIL_INVALID',
    'TOO_MANY_REQUESTS',
    'CUSTOMER_LOGIN_TOKEN_INVALID',
    'CUSTOMER_SESSION_INVALID',
    'SIGN_IN_UNAVAILABLE',
    'CUSTOMER_LOGIN_CODE_INVALID',
    'CODE_UNAVAILABLE',
];

/** The notice a page's `error` search parameter names, or `null` for anything else (a repeated parameter included). */
export function signInNoticeOf(value: unknown): SignInNotice | null {
    return SIGN_IN_NOTICES.find((notice) => notice === value) ?? null;
}
