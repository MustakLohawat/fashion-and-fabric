# Security Spec — FASHION & FABRIC LOHAWAT ERP

## 1. Data Invariants
1. Every document inside `/workspaces/{workspaceId}/...` belongs strictly to `workspaceId`, and `request.auth.uid == workspaceId` is enforced on all reads, lists, creates, updates, and deletes (plus verified email for writes).
2. Every document's `ownerId` must equal `request.auth.uid` on create and remain immutable on update.
3. Document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
4. All timestamps (`createdAt`, `updatedAt`) must match `request.time` on creation and `updatedAt == request.time` on update.
5. Lists inside documents (`items` on invoices, purchases, returns) are strictly bounded (`<= 50` for invoices/purchases, `<= 25` for returns).
6. Completed/redeemed terminal states (`status == 'REDEEMED'` on returns, `status == 'CANCELLED'` on transfers) lock further edits except by the workspace owner/admin override.
7. Shadow/unknown fields are rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.
8. PII (customer phone, email, address, GSTIN) inside `parties`, `invoices`, and `workspaces` is strictly readable only by the workspace owner (`request.auth.uid == workspaceId`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/workspaces/userA/products`.
2. Authenticated `userB` attempting to read `/workspaces/userA/invoices`.
3. Authenticated `userB` attempting to write to `/workspaces/userA/parties/p1`.
4. Unverified email token writing `/workspaces/userA/brands/b1`.
5. Creating a product with `ownerId: "someoneElse"` instead of `request.auth.uid`.
6. Shadow update injecting `isAdmin: true` into `/workspaces/userA/products/p1`.
7. Oversized ID poisoning: creating `/workspaces/userA/products/{200-char-junk}`.
8. Client-spoofed `createdAt` timestamp not equal to `request.time`.
9. Invoice containing 51 line items (exceeds `<= 50` bound).
10. Updating `ownerId` or `createdAt` on an existing branch or invoice.
11. Creating a product with negative `salePrice` or `mrp` or non-string `name`.
12. Passing a 500-character string into `gstin` or `barcode`.
