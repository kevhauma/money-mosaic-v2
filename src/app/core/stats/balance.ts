/**
 * The balance rule lives in the repo-root `shared/` workspace so the server's MCP `get_balances`
 * tool counts a balance exactly as the Accounts page does (TICKET-SOLID-09).
 */
export * from 'shared/balance';
