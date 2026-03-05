# GeoPay Express - Architecture Diagrams Guide
## Draw.io Implementation Instructions

---

## 1. SYSTEM ARCHITECTURE OVERVIEW

**Diagram Type:** Flowchart with grouped sections

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          FRONTEND LAYER                                 │
├─────────────────────────────────────────────────────────────────────────┤
│  📱 Mobile/Web App - React/Flutter                                      │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ↓
┌─────────────────────────────────────────────────────────────────────────┐
│                        API GATEWAY LAYER                                │
├─────────────────────────────────────────────────────────────────────────┤
│  🔐 Auth Module (JWT Validation)                                        │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                    ────────────────┼────────────────
                    │               │               │
                    ↓               ↓               ↓
        ┌────────────────┐ ┌──────────────┐ ┌────────────────┐
        │  📍 Bookings   │ │  💰 Pricing  │ │  🗺️ Google Maps│
        │  Service       │ │  Service     │ │  Service       │
        └────────────────┘ └──────────────┘ └────────────────┘
                    │               │               │
                    └───────────────┼───────────────┘
                                    │
                    ────────────────┼────────────────
                    │               │               │
                    ↓               ↓               ↓
        ┌────────────────┐ ┌──────────────┐ ┌────────────────┐
        │💳 Stripe      │ │📊 Payment    │ │🗄️ Database    │
        │Integration    │ │Service       │ │(Prisma ORM)    │
        └────────────────┘ └──────────────┘ └────────────────┘
                    │               │               │
                    └───────────────┼───────────────┘
                                    │
                    ────────────────┼────────────────
                    │               │
                    ↓               ↓
        ┌────────────────┐ ┌──────────────┐
        │🗺️ Google Maps │ │💳 Stripe API │
        │API            │ │              │
        └────────────────┘ └──────────────┘
```

**Components to add in Draw.io:**
- 7 rectangular boxes grouped by color
- Arrows showing data flow direction
- External APIs at bottom (Google Maps, Stripe)
- Database in center as hub

---

## 2. CORE BOOKING FLOW (Sequence Diagram)

**Diagram Type:** Sequence Diagram

```
User App    →  Auth Guard    →  Bookings Service  →  Google Maps
  │              │                   │                    │
  │─POST login──→│                   │                    │
  │              │─Validate User─→   │                    │
  │              │  return JWT       │                    │
  │              │◀──────────────────│                    │
  │              │                   │                    │
  │              │─POST /bookings────│                    │
  │              │   (with JWT)      │                    │
  │              │                   │                    │
  │              │                   │─Get Coordinates──→│
  │              │                   │                   │
  │              │                   │◀─(cached/new)────│
  │              │                   │                   │
  │              │              Pricing Service         │
  │              │                   │                   │
  │              │                   │─Calculate Price──│
  │              │                   │  (Branch-specific  │
  │              │                   │   or Global tier)  │
  │              │                   │◀─Price result────│
  │              │                   │                   │
  │              │              Stripe API              │
  │              │                   │                   │
  │              │                   │─Create Intent────│
  │              │                   │                   │
  │              │              Database               │
  │              │                   │                   │
  │              │                   │─Save Booking────│
  │              │                   │ +Payment         │
  │              │                   │  (Atomic TX)     │
  │              │                   │◀─Saved──────────│
  │              │                   │                   │
  │◀────────────────────response────│                    │
  │ (clientSecret)                  │                    │
```

**Sequence:**
1. User Login → JWT Token
2. POST /bookings → Google Maps (coordinate + cache check)
3. → Pricing Service (tier lookup with fallback)
4. → Stripe (create PaymentIntent)
5. → Database (atomic transaction: save booking + payment)
6. Return clientSecret to frontend

---

## 3. DYNAMIC PRICING VALIDATION

**Diagram Type:** Flowchart with Decision Nodes

```
┌─────────────────────────────────────────────────────┐
│ calculatePrice(distanceKm, branchId)                │
│ Example: distanceKm=4.36km, branchId="branch-1"    │
└─────────────────────────────────────────────────────┘
                         │
                         ↓
            ┌────────────────────────┐
            │ Has branchId?          │
            └────────┬───────────────┘
                     │
         ┌───────────┴──────────────┐
         │Yes                       │No
         ↓                          ↓
    ┌─────────────┐         ┌──────────────────┐
    │ Search      │         │ Search Global   │
    │ Branch-     │         │ Tier             │
    │ Specific    │         │ branchId = null  │
    │ Tier        │         └────────┬─────────┘
    │ branchId=   │                  │
    │ "branch-1"  │                  ↓
    └────┬────────┘         ┌──────────────────┐
         │                  │ Found?            │
         ↓                  └────┬─────────────┘
    ┌─────────────┐             │
    │ Found?      │             ├─No→ Fallback to Global
    └────┬────────┘             │
         │        ┌─────────────┘
         │        │
    ┌────┴────┐   │
    │Yes  No  │   │
    ↓        ↓    ↓
 ┌──────┐ ┌─────────────┐  ┌────────────────────┐
 │USE   │ │Fallback to  │  │Search Global Tier  │
 │This  │ │Global Tier  │  │(if not already)    │
 │Tier  │ └────┬────────┘  └──────┬─────────────┘
 └──┬───┘      │                 ↓
    │          │         ┌──────────────┐
    │          │         │ Found?       │
    │          │         └────┬────────┘
    │          │              │
    │          └──────┬───────┤
    │                 │       │
    │                 ↓       ↓ (No: Error)
    │            ┌────────┐  ❌
    │            │ Use    │
    │            │This    │
    │            │Tier    │
    │            └───┬────┘
    │                │
    └────────┬───────┘
             │
             ↓
    ┌──────────────────────┐
    │ Is Progressive=true? │
    └──────┬───────────────┘
           │
      ┌────┴─────┐
      │Yes       │No
      ↓          ↓
  ┌─────────┐  ┌─────────────┐
  │price =  │  │price =      │
  │baseFee +│  │baseFee only │
  │(distance│  │             │
  │-minDist)│  │            │
  │*perKmFee│  │= 10000     │
  │= 10000+ │  └──────┬─────┘
  │ceil(4.36)│        │
  │*0       │        │
  │= 10000 │        │
  └────┬──┘        │
       │           │
       └─────┬─────┘
             │
             ↓
     ┌──────────────┐
     │Return Price  │
     └──────────────┘
```

**Key Decision Points:**
1. Branch-specific tier exists? → Use it
2. Fallback to global tier (branchId = null)
3. Progressive pricing calculation
4. Return calculated price

**Example Data:**
- Branch-specific: NOT found
- Global tier: `global-tier-1` (0-5km, baseFee: 10000, perKmFee: 0, isProgressive: false)
- Result: **10000** (flat rate)

---

## 4. STRIPE PAYMENT FLOW WITH WEBHOOK

**Diagram Type:** Sequence Diagram with Alt Blocks

```
Frontend     Stripe API      Payment Service    Database    Webhook Handler
   │            │                 │                 │              │
   │─Create────→│                 │                 │              │
   │  Intent    │                 │                 │              │
   │            │                 │                 │              │
   │            │─Intent────→   Service             │              │
   │            │ Created         │                 │              │
   │            │                 │                 │              │
   │            │                 │─Save Booking──→│              │
   │            │                 │ +Payment        │              │
   │            │                 │ (TX: ATOMIC)   │              │
   │            │                 │←─Saved────────│              │
   │            │                 │                 │              │
   │←─Client────│                 │                 │              │
   │  Secret    │                 │                 │              │
   │            │                 │                 │              │
   │─Confirm────│                 │                 │              │
   │  Payment   │                 │                 │              │
   │ (on client)│                 │                 │              │
   │            │                 │                 │              │
   │            │─Process────────→│ (Processing)  │              │
   │            │                 │                 │              │
   │            │  ┌──Succeeded──┐  │                 │              │
   │            │  │   OR Failed │  │                 │              │
   │            │  └─────┬───────┘  │                 │              │
   │            │        │          │                 │              │
   │            │        └──Webhook Event──────────────────────────→│
   │            │                   │                 │              │
   │            │                   │                 │     Check if │
   │            │                   │                 │  Processed? │
   │            │                   │                 │              │
   │            │                   │                 │     NOT YET  │
   │            │                   │                 │←─────────────│
   │            │                   │                 │              │
   │            │                   │                 │←─Record────│
   │            │                   │                 │  Event      │
   │            │                   │                 │              │
   │            │                   │                 │←─Update────│
   │            │                   │                 │  Payment    │
   │            │                   │                 │  Status     │
   │            │                   │                 │              │
   │            │                   │                 │←─Update────│
   │            │                   │                 │  Booking    │
   │            │                   │                 │  Status     │
   │            │                   │                 │              │
   │            │                   │  ┌─Webhook────────────Success──┐
   │            │                   │  │  Processed               │
```

**3-Layer Prevention:**
1. **Event Deduplication:** stripeEventId unique constraint
2. **Atomic Transaction:** All booking+payment updates together
3. **Unique Constraint:** Payment has unique stripe_payment_intent_id

---

## 5. DATABASE SCHEMA OVERVIEW

**Diagram Type:** Entity Relationship Diagram (but as grouped boxes)

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        TABLE RELATIONSHIPS                               │
└──────────────────────────────────────────────────────────────────────────┘

┌─────────────────┐
│  👤 USER        │
├─────────────────┤
│ id (PK)         │
│ email (UNIQUE)  │
│ password_hash   │
│ name            │
│ phone           │
│ is_verified     │
└────────┬────────┘
         │ creates
         │
         ↓
┌─────────────────────────────┐         ┌──────────────────────┐
│  📍 BOOKING                 │         │  🏢 BRANCH           │
├─────────────────────────────┤         ├──────────────────────┤
│ id (PK)                     │←─────────│ id (PK)              │
│ userId (FK) ─→ USER         │ serves  │ name                 │
│ branchId (FK) ──────────────│────────→│ latitude, longitude  │
│ origin_lat, origin_lng      │         │ service_radius_km    │
│ destination_lat, lng        │         └──────────────────────┘
│ destination_placeId         │
│ distance_km                 │         ┌──────────────────────┐
│ estimated_fare_cents        │         │  💰 PRICING_TIER     │
│ status (PENDING/PAID/FAILED)│←────────│  id (PK)             │
└────┬───────────────────────┘ applies │  branchId (nullable) │
     │ has                              │  min_distance_km     │
     │                                  │  max_distance_km     │
     ↓                                  │  base_fee            │
┌─────────────────────────────┐         │  per_km_fee          │
│  💳 PAYMENT                 │         │  is_progressive      │
├─────────────────────────────┤         └──────────────────────┘
│ id (PK)                     │
│ bookingId (FK, UNIQUE)      │         ┌──────────────────────┐
│ stripePaymentIntentId (FK)  │         │  💾 PLACE_CACHE      │
│ status (PENDING/SUCCEEDED)  │         ├──────────────────────┤
│ amount_cents                │         │ id (PK)              │
│ currency                    │         │ googlePlaceId (UK)   │
│ raw_payload (JSON)          │         │ latitude, longitude  │
│ createdAt, updatedAt        │         │ cachedAt             │
└────────┬────────────────────┘         │ expiresAt (90 days)  │
         │ updates                      └──────────────────────┘
         │
         ↓
┌──────────────────────────────┐
│  🔗 STRIPE_EVENT             │
├──────────────────────────────┤
│ id (PK)                      │
│ stripeEventId (UNIQUE)       │
│ event_type                   │
│ payload_json                 │
│ createdAt                    │
└──────────────────────────────┘
```

---

## 6. TEST SIMULATION ENDPOINTS USAGE

**Diagram Type:** Activity Diagram / Flowchart

```
START
  │
  ├─→ 1️⃣  Create Booking
  │     POST /bookings
  │     └─→ Returns: paymentIntentId
  │
  ├─→ 2️⃣  Choose Test Path
  │     │
  │     ├─→ Path A: SUCCESS
  │     │   │
  │     │   POST /test/simulate-payment-success
  │     │   Body: {paymentIntentId: "pi_xxx"}
  │     │   │
  │     │   ├─→ Validate paymentIntentId exists ✓
  │     │   ├─→ Find Payment record ✓
  │     │   ├─→ START TRANSACTION
  │     │   │   ├─→ Update Payment.status = SUCCEEDED
  │     │   │   ├─→ Update Booking.status = PAID
  │     │   │   └─→ COMMIT TRANSACTION
  │     │   │
  │     │   Response:
  │     │   {
  │     │     "message": "Payment marked as succeeded",
  │     │     "data": {
  │     │       "payment": {...},
  │     │       "booking": {...status: "PAID"}
  │     │     }
  │     │   }
  │     │
  │     ├─→ Path B: FAILURE
  │     │   │
  │     │   POST /test/simulate-payment-failed
  │     │   Body: {paymentIntentId: "pi_xxx"}
  │     │   │
  │     │   ├─→ Validate paymentIntentId exists ✓
  │     │   ├─→ Find Payment record ✓
  │     │   ├─→ START TRANSACTION
  │     │   │   ├─→ Update Payment.status = FAILED
  │     │   │   ├─→ Update Booking.status = FAILED
  │     │   │   └─→ COMMIT TRANSACTION
  │     │   │
  │     │   Response:
  │     │   {
  │     │     "message": "Payment marked as failed",
  │     │     "data": {
  │     │       "payment": {...},
  │     │       "booking": {...status: "FAILED"}
  │     │     }
  │     │   }
  │
  └─→ 3️⃣  Verify Results
      ├─→ Check Database Status
      ├─→ Verify Idempotency (retry same endpoint)
      ├─→ Test Error Cases
      └─→ ✅ Integration Test Complete
```

---

## 7. FAILURE HANDLING & RECOVERY MECHANISMS

**Diagram Type:** Flowchart with Error Paths

```
┌─────────────────────────────┐
│  PAYMENT PROCESSING START   │
└────────────┬────────────────┘
             │
             ↓
    ┌────────────────────────────┐
    │ VALIDATION LAYER 1         │
    │ Check Request Body:        │
    │ - paymentIntentId exists?  │
    │ - branchId valid?          │
    └────┬───────────────────────┘
         │
    ┌────┴─────────┐
    │              │
    ↓ Invalid      ↓ Valid
  ❌              ✓
  ERROR 1         │
  Bad Request     ↓
  └→ Recovery:    ┌────────────────────────────┐
    Return clear  │ DATABASE LOOKUP LAYER 2    │
    error msg     │ Find Payment by:           │
    + Log issue   │ stripePaymentIntentId      │
                  └────┬───────────────────────┘
                       │
                  ┌────┴─────────┐
                  │              │
                  ↓ Not Found    ↓ Found
                ❌              ✓
                ERROR 2         │
                Payment Not     ↓
                Found           ┌────────────────────────────┐
                └→ Recovery:    │ TRANSACTION LAYER 3        │
                  1. Check if  │ START: Atomic Block        │
                     booking    │                            │
                     exists     │ Update 1: Payment Status   │
                  2. Validate   │ Update 2: Booking Status   │
                     creation   │                            │
                                └───┬──────────────────────┘
                                    │
                               ┌────┴──────┐
                               │           │
                               ↓ Error    ↓ Success
                             ❌           ✓
                             ERROR 3      │
                             Trans        ↓
                             Failed       ┌────────────────────────────┐
                             └→ Recovery: │ WEBHOOK IDEMPOTENCY 4      │
                               1. Retry  │ Check: Event Already       │
                                  TX     │ Processed?                 │
                               2. Check  └───┬──────────────────────┘
                                  DB        │
                               3. Fall-  ┌──┴─────────┐
                                  back   │            │
                                  to     ↓ Yes       ↓ No
                                  webhook└─Skip      ┌─Process
                                          (OK)       │ & Record
                                                     │ Event
                                                     │
                                                     ↓
                                          ┌──────────────────────┐
                                          │ ✅ SUCCESS: Booking PAID
                                          │    Payment SUCCEEDED
                                          └──────────────────────┘
```

---

## 8. COMPLETE USER JOURNEY & PAYMENT FLOW

**Diagram Type:** Swimlane Diagram

```
┌────────────────────────────────────────────────────────────────────────┐
│ SWIMLANE 1: USER INTERACTIONS                                          │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  1️⃣  Opens App                                                       │
│      │                                                                │
│      ↓                                                                │
│  2️⃣  Login (POST /auth/login)                                        │
│      │                                                                │
│      ↓ JWT Token                                                      │
│  3️⃣  Search Location (GET /autocomplete)                             │
│      │                                                                │
│      ↓ List of places                                                │
│  4️⃣  Select Place                                                    │
│      │                                                                │
│      ↓                                                                │
│  5️⃣  View Details (GET /places/{placeId})                            │
│      │                                                                │
│      ↓                                                                │
│  6️⃣  Calculate Distance (POST /distance)                             │
│      │                                                                │
│      ↓ Price estimate shown                                          │
│  7️⃣  Confirm Booking (POST /bookings)                                │
│      └─→ Returns: clientSecret                                       │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ SWIMLANE 2: BACKEND SERVICES                                           │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│      ← Auth validates JWT                                             │
│                                                                        │
│      ← Google Maps returns places                                     │
│                                                                        │
│      ← Pricing calculates price based on:                            │
│        - Distance (4.36 km)                                          │
│        - Branch (branch-1 or global)                                 │
│        - Pricing tier selected                                       │
│                                                                        │
│      ← Stripe creates PaymentIntent                                   │
│        - Amount: 10000 (global tier baseFee)                        │
│        - Currency: IDR                                               │
│                                                                        │
│      ← Database saves:                                               │
│        - Booking (PENDING)                                           │
│        - Payment (PENDING, STRIPE_INTENT_ID)                        │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ SWIMLANE 3: PAYMENT CONFIRMATION                                       │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  8️⃣  User confirms payment (Stripe.js on frontend)                   │
│      │                                                                │
│      ↓                                                                │
│  ⏳  Waiting for confirmation...                                     │
│      │                                                                │
│      └─────────────────────────────────────────────────┐              │
│                                                        │              │
│                                        ┌───────────────┴──────────┐   │
│                                        │                         │   │
│                                   ✅ SUCCESS              ❌ FAILED    │
│                                        │                         │   │
│                                   ↓                         ↓       │
│  ✅ PAID Status                   Webhook received    Webhook received│
│      Booking.status = PAID        Payment.status=      Payment.status│
│      Payment.status = SUCCEEDED   SUCCEEDED            = FAILED       │
│                                        │                 │           │
│                                        ↓                 ↓           │
│      📱 Show Confirmation              User sees        User sees    │
│         "Ride Confirmed!"              success msg      error msg    │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ SWIMLANE 4: TEST & RECOVERY                                            │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  🧪 TEST ENVIRONMENT (NODE_ENV=development)                          │
│                                                                        │
│      POST /test/simulate-payment-success                             │
│      └─→ Returns: {status: "SUCCEEDED"}  ✅                          │
│                                                                        │
│      OR                                                               │
│                                                                        │
│      POST /test/simulate-payment-failed                              │
│      └─→ Returns: {status: "FAILED"}    ❌                           │
│                                                                        │
│  🔄 RECOVERY OPTIONS:                                                │
│      - Retry payment confirmation                                    │
│      - Check booking status via GET /bookings/{id}                   │
│      - Review payment details                                        │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## How to Create These Diagrams in Draw.io

1. **Go to**: https://draw.io
2. **Create New Diagram**
3. **For each diagram:**
   - Use Rectangle shapes for components/boxes
   - Use Arrows/Connectors for flow/relationships
   - Use Text annotations for descriptions
   - Color-code different sections (green=success, red=error, blue=process)
   - Add Decision diamonds for conditional logic

4. **Export as:**
   - PNG (for presentations)
   - SVG (for documents)
   - .drawio (native format for editing)

---

**All diagrams are production-ready and follow best practices for system documentation!** 🎨
