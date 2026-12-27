# Twiggy Genie — Architecture

## System overview

```mermaid
flowchart LR
  U[Customer] --> UI[React / Vite frontend]
  UI -->|HTTPS REST and SSE| API[Express Commerce API]
  API --> AUTH[JWT scopes and ownership]
  API --> FOOD[Discovery, food safety and pricing]
  API --> ORDER[Cart, confirmation and order services]
  API --> AGENT[Genie agent and bounded memory]
  AGENT <-->|AI SDK| GEMINI[Gemini]
  AGENT <-->|Restricted MCP token| MCP[Stateless Streamable HTTP MCP]
  MCP -->|Authenticated REST| API
  FOOD --> DB[(PostgreSQL)]
  ORDER --> DB
  API --> SIM[Order lifecycle simulator]
  SIM --> DB
  UI -->|Explicit user approval| ORDER
```

The browser never receives a Gemini key, database credential or JWT signing secret. The
Commerce API owns business rules, transaction boundaries and identity. The MCP server
forwards validated requests with a restricted token; it does not own a database.
The model can discover food, manage carts, preview and track orders; placement and
cancellation are reserved for trusted application actions in Genie.

## Database model

Source of truth: `backend/src/prisma/contract.prisma` and the checked-in Prisma migration.
The personal ordering flow uses the following tables. Optional cardinalities correspond to nullable foreign keys or optional reverse relationships.

```mermaid
erDiagram
  USER ||--o| USER_PROFILE : has
  USER ||--o{ ADDRESS : saves
  USER ||--o| CART : owns
  RESTAURANT ||--o{ DISH : offers
  RESTAURANT o|--o{ CART : selected_for
  CART ||--o{ CART_ITEM : contains
  DISH ||--o{ CART_ITEM : references
  USER ||--o{ ORDER_CONFIRMATION : authorizes
  CART o|--o{ ORDER_CONFIRMATION : snapshots
  ADDRESS ||--o{ ORDER_CONFIRMATION : selected_for
  USER ||--o{ ORDER : places
  RESTAURANT ||--o{ ORDER : fulfills
  ADDRESS ||--o{ ORDER : delivery_for
  ORDER_CONFIRMATION ||--o| ORDER : authorizes
  ORDER ||--o{ ORDER_ITEM : contains
  DISH ||--o{ ORDER_ITEM : references
  ORDER ||--o{ ORDER_STATUS_HISTORY : records
```

| Table (actual name) | Important stored fields and constraints |
| --- | --- |
| User | id, unique email, passwordHash, timestamps |
| UserProfile | unique userId, diet, allergens array, city, defaultBudget |
| Address | userId, label, addressLine, city, pincode, coordinates, isDefault |
| Restaurant | dataset id, cuisine/city, coordinates, rating, open hours, availability, price band |
| Dish | dataset id, restaurant_id, veg_type, jain_friendly, allergens, price, spice, prep time, rating |
| Cart | unique userId, nullable restaurantId, version |
| CartItem | cartId, dishId, quantity; unique pair |
| OrderConfirmation | userId, cartId/addressId, cartVersion, cartHash, totalAmount, approval timestamps, expiresAt, isUsed |
| Order | userId, restaurantId, addressId, unique confirmationId, delivery snapshot, pricing, status, ETA and timestamps |
| OrderItem | orderId, dishId, dishName, quantity, unitPrice, totalPrice |
| OrderStatusHistory | orderId, status, message, createdAt |

The schema also contains **GroupSession**, **GroupMember**, and **GroupCartItem** (host, members, per-member items),
with optional group links in Order, OrderItem and OrderConfirmation. These are schema scaffolding;
smart group ordering is deferred, not a working feature. Voice ordering is deferred.

## Checkout and tracking

```mermaid
sequenceDiagram
  participant U as User / UI
  participant A as Commerce API
  participant D as PostgreSQL
  U->>A: POST /api/orders/preview
  A->>D: Validate cart, profile, restaurant and address
  A-->>U: Snapshot, price, ETA, confirmation ID
  U->>A: POST /api/orders/confirm (user scope)
  opt Total above INR 2000
    U->>A: POST /api/orders/confirm-extra (user scope)
  end
  U->>A: Trusted placement request
  A->>D: Lock and revalidate snapshot, expiry and approval
  A->>D: Insert order, consume confirmation, clear cart
  A-->>U: Simulated order ID
  U->>A: GET /api/orders/:id/events
  A-->>U: SSE snapshots and status updates
```

A cart change invalidates approval. Confirmation IDs expire and are single use.
Database locks and the unique confirmation reference prevent duplicate placement.
Order lifecycle: PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED.
Eligible orders may move to CANCELLED; terminal orders do not progress.

## API and MCP contracts

The API uses the original routes, including `/api/eval/token` (configuration-gated),
`/api/auth/mcp-token`, `/api/restaurants/search`, `/api/restaurants/:id/menu`,
`/api/dishes/search`, `/api/cart`, `/api/cart/items`,
`/api/orders/preview`, `/api/orders/confirm`, `/api/orders/confirm-extra`,
`/api/orders/place`, `/api/orders/:id/track`, `/api/orders/:id/cancel`,
`/api/orders/:id/events`, and `/api/chat/stream`.
The MCP HTTP endpoint is POST `/mcp`. Registered tool names are
`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`,
`place_order`, `track_order`, `cancel_order`. Exact names are preserved.

## Trade-offs and limitations

| Decision | Benefit | Limitation |
| --- | --- | --- |
| PostgreSQL and parameterized SQL | Transactions, constraints, explicit filters | Distance/ETA and ranking are computed after candidate retrieval in memory; larger catalogs need spatial indexing and database-side pagination. |
| Stateless MCP | Simple scoped integration | Extra network hop, hosting latency and token lifetime management. |
| Dataset availability mode | Repeatable demo | Opening state and ETA are not live restaurant or traffic information. |
| Single-restaurant cart | Consistent fee and order routing | Multi-restaurant checkout not supported. |
| Confirmation snapshots and locks | Protect approved price and prevent replay | Changing cart or order details requires a fresh preview. |
| Bounded in-memory chat | Low complexity and constrained context | Context expires and disappears on restart; multi-instance deployments require shared storage and coordination. |
| SSE and simulator | Demonstrates live tracking without a carrier | Polling uses database resources; simulated delivery is not real fulfillment. |
| Gemini fallback with mutation guard | Safer handling of transient provider errors | Model quotas/outages and conservative retry rules may interrupt a conversation. |
| Dataset allergy filter | Enforces recorded user restrictions | Labels cannot guarantee real-world ingredient accuracy or cross-contact safety. |
| Free-hosted hackathon demo | Low-cost public evaluation | Cold starts, quotas, shared demo accounts and expiring database; production would need stronger rate limits, monitoring and persistent infrastructure. |

No real payment is collected, and there is no real restaurant fulfillment.
