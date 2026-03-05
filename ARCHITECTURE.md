# GeoPay Express - Architecture & Design Document

## 📐 System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (React/Vue)                    │
│                   Stripe Payment Element                    │
└───────────────────┬─────────────────────────────────────────┘
                    │
        ┌───────────┴──────────┬─────────────────────┐
        │                      │                     │
   ┌────▼────────┐    ┌────────▼──────────┐   ┌─────▼───────────┐
   │ POST /auth   │    │  POST /bookings   │   │ Stripe API      │
   │  - Register  │    │   - Create        │   │  - Create PI    │
   │  - Login     │    │   - Get Status    │   │  - Webhooks     │
   └─────────────┘    └───────────────────┘   └─────────────────┘
        │                      │                     │
        └──────────────────────┼─────────────────────┘
                               │
                    ┌──────────▼──────────┐
                    │    NestJS Server    │
                    │   (Main Application)│
                    └──────────┬──────────┘
                               │
        ┌──────────────────────┼──────────────────────┐
        │                      │                      │
   ┌────▼─────────┐   ┌────────▼─────────┐   ┌──────▼────────┐
   │ Auth Module  │   │ Bookings Module  │   │ Payments      │
   │              │   │                  │   │ Module        │
   │ - JWT        │   │ - Create Booking │   │               │
   │ - bcrypt     │   │ - Branch Logic   │   │ - Stripe Sync │
   │ - Passport   │   │ - Pricing Engine │   │ - Webhook     │
   └──────────────┘   └──────────────────┘   └───────────────┘
        │                      │                      │
        └──────────────────────┼──────────────────────┘
                               │
                    ┌──────────▼──────────────┐
                    │  PostgreSQL Database   │
                    │  (Prisma ORM)          │
                    │                        │
                    │ - users                │
                    │ - branches             │
                    │ - pricing_tiers        │
                    │ - bookings             │
                    │ - payments             │
                    │ - stripe_events        │
                    │ - place_cache          │
                    └────────────────────────┘
```

---

## 🏗️ Module Architecture

### Clean Modular Architecture

```
src/
├── main.ts                          # Application entry point
├── app.module.ts                    # Root module
│
├── modules/                         # Feature modules
│   ├── auth/                        # Authentication
│   │   ├── auth.module.ts
│   │   ├── auth.service.ts
│   │   ├── auth.controller.ts
│   │   ├── dtos/
│   │   │   └── index.ts            # RegisterDto, LoginDto
│   │   └── strategies/
│   │       └── jwt.strategy.ts     # JWT validation
│   │
│   ├── branches/                    # Branch management
│   │   ├── branches.module.ts
│   │   ├── branches.service.ts
│   │   │   └── Haversine distance calculation
│   │   │   └── Nearest branch finding
│   │   └── branches.controller.ts
│   │
│   ├── pricing/                     # Dynamic pricing engine
│   │   ├── pricing.module.ts
│   │   └── pricing.service.ts
│   │       └── NO HARDCODING - all from DB
│   │
│   ├── bookings/                    # Core booking flow
│   │   ├── bookings.module.ts
│   │   ├── bookings.service.ts
│   │   │   └── Core 6-step booking flow
│   │   ├── bookings.controller.ts
│   │   └── dtos/
│   │       └── index.ts            # CreateBookingDto
│   │
│   ├── payments/                    # CRITICAL: Payment sync
│   │   ├── payments.module.ts
│   │   └── payments.service.ts
│   │       ├── processStripeEvent (idempotent)
│   │       ├── simulatePaymentSuccess (test)
│   │       └── simulatePaymentFailed (test)
│   │
│   ├── webhooks/                    # Stripe webhook handler
│   │   ├── webhooks.module.ts
│   │   └── webhooks.controller.ts
│   │       └── Signature verification
│   │
│   └── test-simulation/             # Development only
│       ├── test-simulation.module.ts
│       └── test-simulation.controller.ts
│
└── shared/                          # Shared utilities
    ├── database/
    │   ├── database.module.ts
    │   └── prisma.service.ts       # Database client
    ├── guards/                      # Auth guards (future)
    ├── utils/                       # Utilities (future)
    ├── constants/                   # App constants (future)
    └── decorators/                  # Custom decorators (future)
```

---

## 🔄 Core Booking Flow (6 Steps)

```
User Request to POST /api/v1/bookings
│
├─ 1. Validate JWT Token
│     └─ AuthGuard('jwt') extracts userId from token
│
├─ 2. Fetch Google Place Coordinates
│     └─ Check place_cache first
│     └─ Call Google Places API if not cached
│     └─ Cache for 90 days
│
├─ 3. Find Nearest Valid Branch
│     └─ Get all active branches
│     └─ Calculate Haversine distance
│     └─ Filter by service_radius_km
│     └─ Pick nearest or return error
│
├─ 4. Calculate Dynamic Price
│     └─ Find pricing tier: min_distance ≤ distance ≤ max_distance
│     └─ If progressive: price = base + ((distance - min) × per_km)
│     └─ If flat: price = base
│     └─ ✅ NO HARDCODING - all from DB
│
├─ 5. Create Stripe PaymentIntent
│     └─ amount: calculated_price
│     └─ currency: USD
│     └─ metadata: {userId, googlePlaceId, branchId}
│
└─ 6. Create Booking + Payment (ATOMIC TRANSACTION)
      BEGIN
      ├─ Insert booking (status: PENDING)
      ├─ Insert payment (status: PENDING)
      COMMIT
      └─ Return clientSecret to frontend
```

---

## 💳 Payment Synchronization (Critical)

### The Challenge

When payment completes on Stripe, the backend must synchronize state:

```
┌──────────────┐
│ Stripe Side  │  
│              │
│ Payment OK   │ ──[webhook]──> Server received
│              │                   │
│              │                   ├─ DB update fails?
│              │                   │  Response error 500
│              │                   │
│              │ <──[retry]──── Stripe retries webhook
│              │
│ Payment OK   │ ──[webhook]──> Server received again
│              │                   ├─ Duplicate charge?
│              │                   │  Prevented by idempotency
└──────────────┘
```

### Solution: Triple-Layer Protection

#### Layer 1: Event Deduplication
```sql
CREATE TABLE stripe_events (
  id UUID PRIMARY KEY,
  stripe_event_id VARCHAR UNIQUE,  -- ← Prevents duplicates
  event_type VARCHAR,
  payload JSONB,
  processed_at TIMESTAMP
);
```

When webhook arrives:
1. Check if `stripe_event_id` exists → if yes, return success (idempotent)
2. If no, process event
3. Record `stripe_event_id` FIRST (before state changes)

#### Layer 2: Unique Constraints
```sql
CREATE TABLE payments (
  stripe_payment_intent_id VARCHAR UNIQUE  -- ← One charge per PI
);

CREATE TABLE bookings (
  stripe_payment_intent_id VARCHAR UNIQUE  -- ← One booking per PI
);
```

Even if duplicate insertion is attempted, database rejects it.

#### Layer 3: Atomic Transactions
```typescript
await this.prisma.$transaction(async (prisma) => {
  // All-or-nothing
  await prisma.stripeEvent.create(...);  // Record FIRST
  await prisma.payment.update(...);
  await prisma.booking.update(...);
});
```

If any step fails, all rolled back. Stripe retries.

---

## 🔒 Webhook Handler Flow (Production-Ready)

```
POST /api/v1/webhooks/stripe
│
├─ 1. Verify Stripe Signature
│     ├─ Extract stripe-signature header
│     ├─ Verify HMAC-SHA256 signature
│     └─ Prevent spoofed webhooks
│
├─ 2. Check Idempotency
│     └─ SELECT from stripe_events WHERE stripe_event_id = ?
│     └─ If found → return 200 OK (safe to retry)
│     └─ If not found → continue
│
├─ 3. Determine Status
│     ├─ If payment_intent.succeeded → SUCCEEDED
│     ├─ If payment_intent.payment_failed → FAILED
│     └─ Else → ignore event
│
├─ 4. Atomic State Update
│     BEGIN TRANSACTION
│     ├─ INSERT stripe_events (record FIRST)
│     ├─ UPDATE payments status
│     └─ UPDATE bookings status
│     COMMIT
│
└─ 5. Return 200 OK
      └─ Acknowledge to Stripe
```

---

## 📊 Database Schema

### Relationships
```
users (1) ────────────────────────────────────── (many) bookings
                                                        │
                                                        │ 1:1
                                                        │
                                                   payments

branches (1) ────────────────────────────────────── (many) bookings
        │
        │ many
        │
   pricing_tiers

bookings ←→ stripe_events (by stripe_payment_intent_id)

bookings ←→ place_cache (by google_place_id)
```

### Key Tables

**users**
- Primary key: id (UUID)
- Unique: email
- For: JWT authentication

**branches**
- Primary key: id (UUID)
- Fields: latitude, longitude, service_radius_km
- For: Location-based branch selection

**pricing_tiers**
- Primary key: id (UUID)
- Foreign key: branch_id (nullable = global)
- Unique: (branch_id, min_distance_km, max_distance_km)
- For: Dynamic price calculation (NO HARDCODING)

**bookings**
- Primary key: id (UUID)
- Foreign keys: user_id, branch_id
- Unique: stripe_payment_intent_id
- For: Booking record with payment link

**payments**
- Primary key: id (UUID)
- Foreign key: booking_id (1:1)
- Unique: stripe_payment_intent_id
- For: Payment status synchronization

**stripe_events**
- Primary key: id (UUID)
- Unique: stripe_event_id (CRITICAL for idempotency)
- For: Webhook deduplication

**place_cache**
- Primary key: id (UUID)
- Unique: google_place_id
- For: Google Places API cost optimization

---

## 🔐 Security Architecture

### Authentication Flow
```
1. User registers/logs in
2. Backend returns JWT (HS256 signed)
3. Client includes JWT in Authorization header
4. JwtStrategy validates token and extracts userId
5. Request proceeds with req.user.userId
```

### JWT Structure
```
Header: {
  "alg": "HS256",
  "typ": "JWT"
}

Payload: {
  "sub": "user-id-uuid",
  "iat": 1234567890,
  "exp": 1234654290  // 7 days later
}
```

### Stripe Signature Verification
```
Stripe sends: stripe-signature: t=<timestamp>,v1=<signature>
Server verifies: HMAC-SHA256(secret, body) == signature
Prevents: Spoofed webhooks
```

---

## 🚀 Deployment Architecture

### Development
```
Docker Compose
├─ PostgreSQL (5432)
└─ Redis (6379)

NestJS Dev Server
├─ ts-node (auto-reload)
└─ Swagger enabled
```

### Production
```
Docker Container
├─ NestJS compiled (dist/)
├─ Node.js runtime
└─ Environment variables

PostgreSQL (managed service)
├─ Backups enabled
├─ SSL/TLS enabled
└─ Connection pooling

Redis (optional cache)
└─ For reconciliation jobs
```

---

## 📈 Scalability Considerations

### Current State
- Single NestJS instance
- Prisma connection pooling
- Database as bottleneck

### Future Improvements
1. **Horizontal Scaling**
   - Load balancer
   - Multiple NestJS instances
   - Redis for session storage

2. **Background Jobs**
   - BullMQ for async tasks
   - Payment reconciliation job
   - Report generation

3. **Caching**
   - Redis for branches/pricing tiers
   - TTL-based cache invalidation

4. **Database**
   - Read replicas for queries
   - Sharding for bookings table
   - Archive old payment records

---

## 🧪 Testing Strategy

### Unit Tests
- Service methods
- Pricing calculation
- Distance calculation

### Integration Tests
- Booking creation flow
- Payment webhook handling
- Database transactions

### End-to-End Tests
- Full user journey
- Stripe webhook simulation
- Error scenarios

### Manual Testing
- Postman collection
- Test endpoints (dev only)
- Stripe CLI for webhooks

---

## 📋 Implementation Guarantees

### Data Integrity
✅ Booking + Payment always created together  
✅ Stripe PaymentIntent ID is unique  
✅ No duplicate charges possible  

### Payment Reliability
✅ Webhook idempotency prevents duplicates  
✅ Atomic transactions ensure consistency  
✅ Stripe auto-retry handles failures  

### Pricing Correctness
✅ All prices from database  
✅ NO hardcoded values  
✅ Dynamic update without code change  

### User Safety
✅ JWT prevents unauthorized access  
✅ Password hashed with bcrypt  
✅ Stripe signature verification

---

## 🎯 Design Patterns Used

1. **Modular Monolith**: NestJS modules for separation of concerns
2. **Service Layer**: Business logic in services
3. **Dependency Injection**: NestJS DI container
4. **Repository Pattern**: Prisma ORM abstracts database
5. **Middleware Pattern**: Auth guards for protection
6. **Webhook Pattern**: Event-driven payment sync
7. **Idempotency Pattern**: Safe retry mechanism

---

## 📚 References

- **Haversine Formula**: Distance calculation between lat/lng coordinates
- **JWT**: Industry standard for API authentication
- **Stripe Webhooks**: Event-based payment synchronization
- **PostgreSQL Transactions**: ACID guarantees
- **NestJS**: Modular TypeScript framework
