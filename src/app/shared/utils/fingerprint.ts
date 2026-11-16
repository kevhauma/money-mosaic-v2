/**
 * The duplicate fingerprint lives in the repo-root `shared/` workspace so the server's import commit
 * recognises a row exactly as the client does (TICKET-SRV-21). This re-export keeps every
 * `@/shared/utils` import unchanged.
 */
export * from 'shared/fingerprint';
