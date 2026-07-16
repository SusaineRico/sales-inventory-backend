# Sales & Inventory Management System — Backend API

A RESTful API for managing product inventory and sales transactions, built as a portfolio project demonstrating core Information Systems concepts: inventory control, transactional integrity, role-based access, and sales reporting.

## Features

- **Authentication & Authorization** — JWT-based login with `admin` and `staff` roles
- **Inventory Management** — Full CRUD for products, with automatic low-stock flagging
- **Sales Processing** — Records sales and atomically deducts stock (using MongoDB transactions, so a sale can never leave inventory in an inconsistent state)
- **Reporting** — Sales history with date filtering, plus a summary endpoint (today's total, top-selling products)

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB with Mongoose ODM
- **Auth:** JSON Web Tokens (JWT), bcrypt for password hashing

## Project Structure

```
sales-inventory-backend/
├── config/
│   └── db.js              # MongoDB connection
├── controllers/
│   ├── authController.js  # Register/login logic
│   ├── productController.js
│   └── saleController.js  # Includes atomic stock deduction
├── middleware/
│   └── authMiddleware.js  # JWT verification + role checks
├── models/
│   ├── User.js
│   ├── Product.js
│   └── Sale.js
├── routes/
│   ├── authRoutes.js
│   ├── productRoutes.js
│   └── saleRoutes.js
├── server.js
├── .env.example
└── package.json
```

## Getting Started

### 1. Install dependencies
```bash
npm install
```

### 2. Set up environment variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

You'll need a MongoDB connection string — the easiest way is a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster.

### 3. Run the server
```bash
npm run dev    # development, with auto-reload
npm start      # production
```

The API will run on `http://localhost:5000` by default.

## API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Log in, returns JWT |

### Products
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/products` | Logged in | List all products (`?lowStock=true` to filter) |
| GET | `/api/products/:id` | Logged in | Get a single product |
| POST | `/api/products` | Admin only | Create a product |
| PUT | `/api/products/:id` | Admin only | Update a product |
| DELETE | `/api/products/:id` | Admin only | Delete a product |

### Sales
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/sales` | Logged in | Create a sale (deducts stock automatically) |
| GET | `/api/sales` | Logged in | Sales history (`?from=&to=` date filter) |
| GET | `/api/sales/summary` | Logged in | Today's totals + top 5 products |

### Example: Creating a sale
```json
POST /api/sales
Authorization: Bearer <token>

{
  "customerName": "Juan Dela Cruz",
  "items": [
    { "productId": "64f...", "quantity": 2 },
    { "productId": "64f...", "quantity": 1 }
  ]
}
```

## Design Notes (for the write-up / defense)

- **Why MongoDB transactions?** Stock deduction and sale creation must succeed or fail together — if we deducted stock but the sale record failed to save, inventory counts would be wrong. Transactions guarantee atomicity.
- **Why role-based middleware instead of role checks in every controller?** Keeps authorization logic centralized and consistent, and makes it obvious at a glance (in the routes file) which endpoints are restricted.
- **Why a virtual `isLowStock` field instead of storing it?** It's a derived value — computing it on read avoids the risk of it going stale if `stockQuantity` changes without updating a stored flag.

## Next Steps (Frontend)

This API is designed to pair with a React frontend for the full portfolio piece — dashboard with charts, product management UI, and a point-of-sale style interface for creating sales.
