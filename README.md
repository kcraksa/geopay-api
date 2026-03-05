# 🚗 GeoPay Express - Advanced Ride-Hailing Booking Platform

> **Enterprise-grade ride-hailing API** with dynamic pricing, Google Maps integration, Stripe payment synchronization, and production-ready error handling.

![Status](https://img.shields.io/badge/Status-Production%20Ready-green)
![Node](https://img.shields.io/badge/Node-18+-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-007ACC)
![NestJS](https://img.shields.io/badge/NestJS-10.2-E0234E)

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Architecture](#architecture)
4. [Tech Stack](#tech-stack)
5. [Quick Start](#quick-start)
6. [API Documentation](#api-documentation)
7. [Database Schema](#database-schema)
8. [Core Flows](#core-flows)
9. [Dynamic Pricing](#dynamic-pricing)
10. [Payment Processing](#payment-processing)
11. [Testing](#testing)
12. [Docker Setup](#docker-setup)
13. [Troubleshooting](#troubleshooting)

---

## 🎯 Overview

GeoPay Express is a **complete backend system** for ride-hailing platforms that handles:

- ✅ **User Authentication** - JWT-based auth with role management
- ✅ **Location Search** - Google Maps API with 90-day intelligent caching
- ✅ **Dynamic Pricing** - Database-driven pricing tiers with branch-specific overrides
- ✅ **Distance Calculation** - Real-time distance matrix from Google Maps
- ✅ **Payment Processing** - Stripe integration with webhook-based synchronization
- ✅ **Idempotent Transactions** - 3-layer prevention of duplicate charges
- ✅ **Failure Recovery** - Auto-recovery for failed bookings and payments
- ✅ **Test Simulation** - Built-in endpoints for testing payment flows

---

## ✨ Features

### Core Booking System
| Feature | Details |
|---------|---------|
| **Place Search** | GET `/api/v1/bookings/search/places` - Text search with Google Maps |
| **Place Autocomplete** | GET `/api/v1/bookings/autocomplete` - Real-time suggestions with location bias |
| **Place Details** | GET `/api/v1/bookings/places/{placeId}` - Coordinates & cached data |
| **Distance Calculation** | POST `/api/v1/bookings/distance` - Real-time distance + estimated price |
| **Booking Creation** | POST `/api/v1/bookings` - Full booking with Stripe PaymentIntent |
| **Booking History** | GET `/api/v1/bookings` - User's booking list with status |

### Payment System
| Feature | Details |
|---------|---------|
| **Stripe Integration** | Create PaymentIntent, webhook handlers, event deduplication |
| **Dynamic Pricing** | Branch-specific or global pricing tiers with progressive calc |
| **Atomic Transactions** | Booking + Payment saved together or rollback entirely |
| **Idempotent Webhooks** | Event deduplication prevents duplicate payments |
| **Recovery Mechanism** | Automatic retry & fallback for failed transactions |

### Testing Features
| Feature | Details |
|---------|---------|
| **Simulation Endpoints** | Test payment success/failure without Stripe account |
| **Swagger Docs** | Interactive API testing at `/api/docs` |
| **Seed Data** | Pre-loaded branches, pricing tiers, users for testing |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      FRONTEND LAYER                            │
│                 📱 Mobile/Web App (React/Flutter)              │
└──────────────────────────────────────┬──────────────────────────┘
                                        │
                                        ↓
┌─────────────────────────────────────────────────────────────────┐
│                    API GATEWAY LAYER                            │
│  🔐 Auth Guard (JWT Validation) + CORS + Rate Limiting         │
└──────────────────────────────────────┬──────────────────────────┘
                                        │
                    ────────────────────┼────────────────────
                    │                   │                   │
                    ↓                   ↓                   ↓
        ┌────────────────────┐  ┌─────────────────┐  ┌─────────────────┐
        │  📍 Bookings       │  │  💰 Pricing     │  │  🗺️ Google Maps │
        │  Service           │  │  Service        │  │  Service        │
        │  - Search places   │  │  - Calc price   │  │  - Geocoding    │
        │  - Distance matrix │  │  - Tier lookup  │  │  - Autocomplete │
        │  - Create booking  │  │  - Progressive  │  │  - Caching      │
        └────────────────────┘  └─────────────────┘  └─────────────────┘
                    │                   │                   │
                    └───────────────────┼───────────────────┘
                                        │
                    ────────────────────┼────────────────────
                    │                   │                   │
                    ↓                   ↓                   ↓
        ┌────────────────────┐  ┌─────────────────┐  ┌─────────────────┐
        │  💳 Stripe         │  │  📊 Payment     │  │  🗄️ Database   │
        │  Integration       │  │  Service        │  │  (Prisma ORM)   │
        │  - Intent create   │  │  - Webhook      │  │  PostgreSQL     │
        │  - Event hooks     │  │  - Idempotent   │  │  7 tables       │
        └────────────────────┘  └─────────────────┘  └─────────────────┘
                                        │
                    ────────────────────┼────────────────────
                    │                   │
                    ↓                   ↓
        ┌────────────────────┐  ┌─────────────────┐
        │  🗺️ Google Maps API │  │  💳 Stripe API │
        │  Places, Distance  │  │  Payments       │
        └────────────────────┘  └─────────────────┘
```

**See detailed architecture diagrams in** [ARCHITECTURE_DIAGRAMS.md](ARCHITECTURE_DIAGRAMS.md)

---

## 🛠️ Tech Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Runtime** | Node.js | 18+ | JavaScript runtime |
| **Language** | TypeScript | 5.3 | Type safety |
| **Framework** | NestJS | 10.2 | Backend framework |
| **Database** | PostgreSQL | 14+ | Data storage |
| **ORM** | Prisma | 5.7 | Database access |
| **Payment** | Stripe | 14.7 | Payment processing |
| **Location** | Google Maps Services JS | 3.4.2 | Places, geocoding |
| **Auth** | JWT (jsonwebtoken) | - | Token-based auth |
| **Docs** | Swagger/OpenAPI | 11.2 | API documentation |
| **Validation** | class-validator | - | DTO validation |
| **Container** | Docker | - | Containerization |

---

## 🚀 Quick Start

### 1. Prerequisites

```bash
# Check versions
node --version    # >= 18.0.0
npm --version     # >= 9.0.0
docker --version  # >= 20.0.0
```

Install required software:
- [Node.js 18+](https://nodejs.org/)
- [Docker & Docker Compose](https://www.docker.com/)
- [Stripe Account](https://dashboard.stripe.com/)
- [Google Cloud Console](https://console.cloud.google.com/)

### 2. Clone & Install

```bash
git clone <repository-url> geopay-express
cd geopay-express

npm install
```

### 3. Environment Configuration

```bash
# Copy example environment
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Database
DATABASE_URL=""

# Stripe
STRIPE_SECRET_KEY=
STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=

# Google Maps
GOOGLE_MAPS_API_KEY=

# JWT
JWT_SECRET=my-super-secret-jwt-key-at-least-32-chars-long-change-in-production
JWT_EXPIRATION=7d

# Server
NODE_ENV=development
PORT=3000

# Testing
ENABLE_TEST_ENDPOINTS=true
```

### 4. Start Database

```bash
# Using Docker Compose
docker-compose up -d

# Verify database started
docker-compose ps
```

### 5. Database Setup

```bash
# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed test data
npm run prisma:seed
```

### 6. Start Server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm run build
npm run start
```

Server will start on **http://localhost:3000**

### 7. Access API Documentation

Open browser to **http://localhost:3000/api/docs**

You'll see interactive Swagger documentation with:
- All endpoints
- Request/response examples
- Try-it-out functionality
- Authorization (JWT) setup

---

## 📚 API Documentation

### Authentication Endpoints

```bash
# Register user
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "John Doe",
  "phone": "+62812345678"
}

# Login
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}

# Response includes JWT token
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "user-123",
    "email": "user@example.com"
  }
}
```

### Booking Endpoints (JWT Required)

```bash
# 1. Search places by text
GET /api/v1/bookings/search/places?q=jakarta
Authorization: Bearer <JWT_TOKEN>

# 2. Get place autocomplete suggestions
GET /api/v1/bookings/autocomplete?input=jakart&lat=-6.2&lng=106.8
Authorization: Bearer <JWT_TOKEN>

# 3. Get place details by ID
GET /api/v1/bookings/places/ChIJ...placeId
Authorization: Bearer <JWT_TOKEN>

# 4. Calculate distance & price
POST /api/v1/bookings/distance
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

{
  "origin": {"lat": -6.2088, "lng": 106.8456},
  "destination": {"lat": -6.1751, "lng": 106.8650}
}

# Response
{
  "distanceMeters": 4367.74,
  "durationSeconds": 720,
  "distanceText": "4.4 km",
  "durationText": "12 mins"
}

# 5. Create booking
POST /api/v1/bookings
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

{
  "destination_address": "Jakarta Convention Center",
  "destination_placeId": "ChIJ...",
  "branch_id": "branch-1"
}

# Response includes Stripe clientSecret
{
  "id": "booking-123",
  "status": "PENDING",
  "estimated_fare_cents": 1000000,
  "payment": {
    "id": "payment-123",
    "stripePaymentIntentId": "pi_xxx",
    "clientSecret": "pi_xxx_secret_xxx"
  }
}

# 6. Get user's bookings
GET /api/v1/bookings
Authorization: Bearer <JWT_TOKEN>

# 7. Get booking details
GET /api/v1/bookings/:id
Authorization: Bearer <JWT_TOKEN>
```

### Testing Endpoints (Development Only)

```bash
# Simulate payment success
POST /api/v1/test/simulate-payment-success
Content-Type: application/json

{
  "paymentIntentId": "pi_1ABC123XYZ"
}

# Response
{
  "message": "Payment marked as succeeded",
  "data": {
    "payment": {...},
    "booking": {
      "status": "PAID"
    }
  }
}

# Simulate payment failure
POST /api/v1/test/simulate-payment-failed
Content-Type: application/json

{
  "paymentIntentId": "pi_1ABC123XYZ"
}
```

---

## 🗄️ Database Schema

### Tables Overview

```
USER (7 columns)
├── id: string (PK)
├── email: string (UNIQUE)
├── password_hash: string
├── name: string
├── phone: string
├── is_verified: boolean
└── timestamps

BRANCH (6 columns)
├── id: string (PK)
├── name: string
├── latitude: float
├── longitude: float
├── service_radius_km: float
└── is_active: boolean

BOOKING (12 columns)
├── id: string (PK)
├── userId: string (FK)
├── branchId: string (FK)
├── origin_lat, origin_lng: float
├── destination_lat, destination_lng: float
├── destination_placeId: string
├── distance_km: float
├── estimated_fare_cents: integer
├── status: PENDING | PAID | FAILED
└── timestamps

PAYMENT (8 columns)
├── id: string (PK)
├── bookingId: string (FK, UNIQUE)
├── stripePaymentIntentId: string (FK)
├── status: PENDING | SUCCEEDED | FAILED
├── amount_cents: integer
├── currency: string
├── raw_payload: JSON
└── timestamps

PRICING_TIER (8 columns)
├── id: string (PK)
├── branchId: string (FK, NULLABLE) ← null = global tier
├── min_distance_km: float
├── max_distance_km: float
├── base_fee: integer (cents)
├── per_km_fee: integer (cents)
├── is_progressive: boolean
└── timestamps

STRIPE_EVENT (5 columns)
├── id: string (PK)
├── stripeEventId: string (UNIQUE)
├── event_type: string
├── payload: JSON
└── createdAt: timestamp

PLACE_CACHE (6 columns)
├── id: string (PK)
├── googlePlaceId: string (UNIQUE)
├── latitude, longitude: float
├── cachedAt: timestamp
└── expiresAt: timestamp (90 days)
```

**Key Design Decisions:**
- `PRICING_TIER.branchId = NULL` means "global tier" (applies to all branches)
- `PRICING_TIER.branchId = "branch-1"` means "branch-specific tier" (overrides global)
- `BOOKING.status` drives workflow (PENDING → PAID/FAILED)
- `STRIPE_EVENT.stripeEventId` prevents duplicate webhook processing
- `PLACE_CACHE.expiresAt` implements 90-day cache with automatic cleanup

---

## 🔄 Core Flows

### Booking Flow

```
1. User Login
   POST /auth/login → JWT Token
   
2. Search Location
   GET /autocomplete?input=jakarta → List of places
   
3. Select Place & Calculate
   POST /distance → Distance + Estimated Price
   
4. Create Booking
   POST /bookings → Booking created, PaymentIntent created, clientSecret returned
   
5. Payment Confirmation (Frontend)
   Stripe.confirmPayment(clientSecret) → Payment processed
   
6. Webhook Event
   Stripe sends payment_intent.succeeded → Payment.status = SUCCEEDED
                                        → Booking.status = PAID
   
7. User Confirmation
   Booking PAID, Ride ready to start
```

**See sequence diagram in** [ARCHITECTURE_DIAGRAMS.md - Section 2](ARCHITECTURE_DIAGRAMS.md#2-core-booking-flow-sequence-diagram)

---

## 💰 Dynamic Pricing

### How It Works

1. **Branch-Specific Tier Priority**
   - Check if pricing tier exists for branch_id = "branch-1"
   - If found: Use it

2. **Global Tier Fallback**
   - If no branch-specific tier, check branch_id = NULL (global)
   - If found: Use it
   - If not found: Error

3. **Price Calculation**
   ```
   If is_progressive = true:
     price = base_fee + ceil((distance - min_distance) * per_km_fee)
   Else:
     price = base_fee (flat rate)
   ```

### Example

**Database Setup:**
```sql
INSERT INTO pricing_tier (id, branch_id, min_distance_km, max_distance_km, base_fee, per_km_fee, is_progressive)
VALUES 
  ('global-tier-1', NULL, 0.0, 5.0, 10000, 0, false),
  ('branch-1-tier-1', 'branch-1', 0.0, 5.0, 15000, 2000, true);
```

**Booking for branch-1, distance 4.36km:**
- Check: branch-1 specific tier? ✓ Found
- Calculate: 15000 + ceil(4.36 * 2000) = 15000 + 8720 = **23,720 IDR**

**Booking for branch-2, distance 4.36km:**
- Check: branch-2 specific tier? ✗ Not found
- Fallback: global tier? ✓ Found
- Calculate: 10000 (flat rate) = **10,000 IDR**

**See detailed flow in** [ARCHITECTURE_DIAGRAMS.md - Section 3](ARCHITECTURE_DIAGRAMS.md#3-dynamic-pricing-validation)

---

## 💳 Payment Processing

### Stripe Integration

**3-Layer Idempotency Prevention:**

1. **Event Deduplication**
   - `STRIPE_EVENT.stripeEventId` is UNIQUE
   - Prevents webhook retries from creating duplicate payments

2. **Atomic Transactions**
   - Booking + Payment saved together
   - All-or-nothing: both succeed or both rollback

3. **Unique Constraints**
   - `PAYMENT.stripePaymentIntentId` is UNIQUE
   - Prevents double-charging same payment intent

### Webhook Flow

```
1. Payment Confirmed on Frontend
   Stripe processes payment
   
2. Stripe Sends Webhook Event
   POST /api/v1/webhooks/stripe
   {
     event_id: "evt_123...",
     type: "payment_intent.succeeded",
     data: {
       object: {
         id: "pi_123...",
         status: "succeeded"
       }
     }
   }
   
3. Webhook Handler
   - Check if event already processed (prevent duplicates)
   - If NOT processed:
     * Record event in DB
     * Update Payment.status = SUCCEEDED
     * Update Booking.status = PAID
   - If already processed: Skip (idempotent)
   
4. Database Transaction
   All updates happen together:
   - CREATE STRIPE_EVENT
   - UPDATE PAYMENT
   - UPDATE BOOKING
   - COMMIT or ROLLBACK
```

**See webhook sequence in** [ARCHITECTURE_DIAGRAMS.md - Section 4](ARCHITECTURE_DIAGRAMS.md#4-stripe-payment-flow-with-webhook)

---

## 🧪 Testing

### Manual Testing with Swagger

1. Open http://localhost:3000/api/docs
2. Click "Authorize" button (top right)
3. Get JWT token:
   ```bash
   POST /auth/login
   {
     "email": "test@example.com",
     "password": "password123"
   }
   ```
4. Copy `accessToken` and paste in Swagger auth dialog
5. Try endpoints with "Try it out" button

### Simulation Endpoints

```bash
# 1. Create booking first
POST /api/v1/bookings
Authorization: Bearer <JWT>
Body: {destination_address: "...", branch_id: "branch-1"}
→ Returns: paymentIntentId

# 2. Simulate payment success
POST /api/v1/test/simulate-payment-success
Body: {paymentIntentId: "pi_xxx"}
→ Booking.status = PAID, Payment.status = SUCCEEDED

# 3. Try again (should work - idempotent)
POST /api/v1/test/simulate-payment-success
Body: {paymentIntentId: "pi_xxx"}
→ Still returns 200 (not error) - shows idempotency works

# 4. Or test failure
POST /api/v1/test/simulate-payment-failed
Body: {paymentIntentId: "pi_yyy"}
→ Booking.status = FAILED, Payment.status = FAILED
```

---

## 🐳 Docker Setup

### Using Docker Compose

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f api

# Stop services
docker-compose down

# Reset database
docker-compose down -v
docker-compose up -d
```

### Docker Compose Configuration

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: geopay
      POSTGRES_PASSWORD: geopay_pass
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  api:
    build: .
    ports:
      - "3000:3000"
    depends_on:
      - postgres
    environment:
      DATABASE_URL: postgresql://postgres:geopay_pass@postgres:5432/geopay
    command: npm run dev

volumes:
  postgres_data:
```

---

## 🔧 Common Commands

```bash
# Development
npm run dev              # Start with hot-reload
npm run build           # Build for production
npm run start           # Run compiled version

# Database
npm run prisma:generate # Generate Prisma client
npm run prisma:migrate  # Run pending migrations
npm run prisma:seed     # Load seed data
npm run prisma:studio   # Open Prisma Studio (GUI)

# Code Quality
npm run lint            # ESLint check
npm run format          # Auto-format code
```

---

## 📊 System Documentation

All architecture diagrams are in **[ARCHITECTURE_DIAGRAMS.md](ARCHITECTURE_DIAGRAMS.md)**

Including:
1. ✅ System Architecture Overview
2. ✅ Core Booking Flow Sequence
3. ✅ Dynamic Pricing Validation
4. ✅ Stripe Payment Flow
5. ✅ Database Schema
6. ✅ Test Simulation Endpoints
7. ✅ Failure Handling & Recovery
8. ✅ Complete User Journey

**For Draw.io implementation, see** [DRAWIO_GUIDE.md](DRAWIO_GUIDE.md)

---

## 🐛 Troubleshooting

### Database Connection Issues

```bash
# Check if PostgreSQL is running
docker-compose ps

# View logs
docker-compose logs postgres

# Reset database
docker-compose down -v
docker-compose up -d postgres
npm run prisma:migrate
npm run prisma:seed
```

### Port Already in Use

```bash
# Kill process on port 3000
lsof -i :3000
kill -9 <PID>

# Or use different port
PORT=3001 npm run dev
```

### JWT Token Errors

```
Error: "secretOrPrivateKey must have a value"
→ Check JWT_SECRET in .env (min 32 chars)
→ Restart server after changing .env
```

### Google Maps API Issues

```
Error: "GOOGLE_MAPS_API_KEY environment variable is not set"
→ Check GOOGLE_MAPS_API_KEY in .env
→ Enable Maps API in Google Cloud Console
→ Check API key restrictions (shouldn't restrict IP for dev)
```

### Stripe Webhook Issues

```
Error: "Invalid Stripe API version"
→ This is already fixed in the codebase
→ If facing new version issues, update Stripe package:
  npm install stripe@latest
```

### Already processed payment

```
POST /bookings returns success
POST /bookings again returns success (idempotent)
→ This is expected! Same booking intent = same result
```

---

## 📈 Performance Tips

1. **Use Caching**
   - Google Maps results cached for 90 days
   - Reduces API calls and costs

2. **Database Indexing**
   - `PRICING_TIER(branchId, minDistanceKm, maxDistanceKm)` is indexed
   - `STRIPE_EVENT(stripeEventId)` is UNIQUE (auto-indexed)

3. **Connection Pooling**
   - Configured in `DATABASE_URL` (Prisma handles it)
   - Max 20 connections by default

---

## 🔐 Security

✅ JWT authentication on protected endpoints
✅ Request validation with class-validator
✅ Stripe webhook verification
✅ Atomic transactions prevent race conditions
✅ Unique constraints prevent duplicates
✅ SQL injection prevention (Prisma prepared statements)

---

## 📄 License

Private project - All rights reserved

---

## 📞 Support

For issues or questions:
1. Check [ARCHITECTURE_DIAGRAMS.md](ARCHITECTURE_DIAGRAMS.md) for system details
2. Review API docs at http://localhost:3000/api/docs
3. Check error logs in terminal
4. Review [Troubleshooting](#troubleshooting) section

### 5. Start Server

```bash
npm run dev
```

Server runs on: `http://localhost:3000`

## Architecture

### Modular Clean Architecture

```
src/
├── modules/
│   ├── auth/           # JWT authentication
│   ├── branches/       # Branch management
│   ├── pricing/        # Dynamic pricing engine
│   ├── bookings/       # Booking creation & management
│   ├── payments/       # Payment processing
│   └── webhooks/       # Stripe webhook handler
├── shared/
│   ├── database/       # Prisma client
│   ├── guards/         # Auth guards
│   ├── utils/          # Utility functions
│   └── constants/      # App constants
└── main.ts             # Entry point
```

## Core Concepts

### 1. Dynamic Pricing (No Hardcoding)

Pricing is fully database-driven. Tiers are defined per-distance range:

```
Distance 0-5 km:  Flat 10,000 IDR
Distance 5-15 km: 10,000 + (distance - 5) × 2,000 IDR (progressive)
Distance 15+ km:  25,000 + (distance - 15) × 3,000 IDR (progressive)
```

**Admin can add/update tiers without code changes.**

### 2. Payment Idempotency

Critical protection mechanisms:

1. **Unique Constraints**: `stripe_payment_intent_id` is unique in both `bookings` and `payments` tables
2. **Event Deduplication**: `stripe_event_id` uniqueness prevents duplicate webhook processing
3. **Atomic Transactions**: Booking + Payment created in single DB transaction
4. **Stripe Auto-Retry**: Failed webhooks are automatically retried by Stripe

### 3. Booking Flow

```
User Request
    ↓
Validate JWT Token
    ↓
Fetch Google Place Coordinates (cached if available)
    ↓
Find Nearest Active Branch (within service radius)
    ↓
Calculate Dynamic Price (from pricing tiers)
    ↓
Create Stripe PaymentIntent
    ↓
Create Booking + Payment (ATOMIC TRANSACTION)
    ↓
Return clientSecret to frontend
    ↓
Frontend completes payment with clientSecret
    ↓
Stripe Webhook triggers success/failure
```

### 4. Payment Synchronization

**Webhook Handler Flow:**

```
Stripe → POST /api/v1/webhooks/stripe
    ↓
Verify Webhook Signature
    ↓
Check if stripe_event_id already processed (idempotency)
    ↓
Record stripe_event_id (prevent future duplicates)
    ↓
Update Payment + Booking Status (ATOMIC)
    ↓
Confirm to Stripe (200 OK)
```

**Why This Ensures Reliability:**

- If Stripe→DB succeeds but response fails: Stripe auto-retries. Next retry finds idempotency record and safely returns success.
- If DB fails during state update: Transaction rolls back. Stripe retries. Next attempt succeeds because Stripe status is authoritative.
- Unique constraints prevent duplicate charges even if webhook fires twice.

### 5. Cost Optimization

**Google Places API:**
- Coordinates are cached in `place_cache` table
- Subsequent requests use cache (no API call)
- Cache expires after 90 days (configurable)

**Stripe:**
- Idempotency keys prevent duplicate PaymentIntent creation
- One charge per booking guaranteed

## API Endpoints

### Authentication

```bash
POST /api/v1/auth/register
{
  "email": "user@example.com",
  "password": "password123"
}

POST /api/v1/auth/login
{
  "email": "user@example.com",
  "password": "password123"
}
```

### Branches

```bash
GET /api/v1/branches
GET /api/v1/branches/:id
POST /api/v1/branches (admin)
```

### Bookings

```bash
POST /api/v1/bookings
{
  "googlePlaceId": "ChIJ...",
  "destinationLat": -6.2088,
  "destinationLng": 106.8456
}

GET /api/v1/bookings
GET /api/v1/bookings/:id
```

### Webhooks

```bash
POST /api/v1/webhooks/stripe
(Stripe webhook - no auth required)
```

### Test Simulation (dev only)

```bash
POST /api/v1/test/simulate-payment-success
{
  "paymentIntentId": "pi_..."
}

POST /api/v1/test/simulate-payment-failed
{
  "paymentIntentId": "pi_..."
}
```

## Database Schema

### users
```sql
id (UUID)
email (unique)
password_hash
created_at
updated_at
```

### branches
```sql
id (UUID)
name
latitude
longitude
service_radius_km
is_active
created_at
updated_at
```

### pricing_tiers
```sql
id (UUID)
branch_id (nullable - null means global)
min_distance_km
max_distance_km
base_fee (cents)
per_km_fee (cents)
is_progressive (boolean)
created_at
updated_at
```

### bookings
```sql
id (UUID)
user_id
branch_id
google_place_id
destination_lat
destination_lng
distance_km
price_total (cents)
status (PENDING | PAID | FAILED | CANCELLED)
stripe_payment_intent_id (unique)
created_at
updated_at
```

### payments
```sql
id (UUID)
booking_id (unique)
stripe_payment_intent_id (unique)
amount (cents)
currency (default: USD)
status (PENDING | SUCCEEDED | FAILED | CANCELLED)
raw_payload (JSON - full Stripe response)
created_at
updated_at
```

### stripe_events
```sql
id (UUID)
stripe_event_id (unique)
event_type
payload (JSON)
processed_at
created_at
```

### place_cache
```sql
id (UUID)
google_place_id (unique)
latitude
longitude
cached_at
expires_at
```

## Failure Scenarios & Recovery

### Scenario 1: Stripe Success → DB Fails
1. User completes payment on Stripe
2. Stripe API returns success
3. Server crashes before saving to DB
4. Booking shows as PENDING (not PAID)
5. Stripe webhook automatically retries
6. Webhook idempotency prevents duplicate charges
7. DB finally updates to PAID status

### Scenario 2: DB Success → Response Fails
1. Booking created + marked PAID in DB
2. Server fails before sending response to Stripe webhook
3. Stripe retries webhook
4. Webhook handler finds stripe_event_id (idempotency)
5. Safely returns success (no duplicate update)

### Scenario 3: Network Timeout
1. User initiates payment
2. Network timeout → unclear status
3. Admin checks booking status (will be PENDING)
4. Optional reconciliation job compares DB vs Stripe
5. Fixes any mismatches automatically

## Testing

### Run Tests
```bash
npm test
npm test:watch
```

### Manual Testing with Postman
1. Import `postman-collection.json`
2. Configure environment variables
3. Test each endpoint

### Test Stripe Locally
```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Listen for Stripe events
stripe listen --forward-to localhost:3000/api/v1/webhooks/stripe

# Trigger test event
stripe trigger payment_intent.succeeded
```

## Error Handling

All endpoints return consistent error responses:

```json
{
  "statusCode": 400,
  "message": "Error description",
  "timestamp": "2026-03-04T15:00:00Z"
}
```

### Common Errors

- `401 Unauthorized`: Invalid or missing JWT
- `400 Bad Request`: Invalid input validation
- `404 Not Found`: Resource doesn't exist
- `409 Conflict`: Duplicate payment intent
- `500 Internal Server Error`: Server error

## Deployment

### Docker Build
```bash
docker build -t geopay-express .
docker run -p 3000:3000 --env-file .env geopay-express
```