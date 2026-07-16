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

## Setup Journey & Troubleshooting Log

Getting the local environment running took longer than expected — documenting it here since it was a good real-world lesson in systematic debugging.

### Issue 1: MongoDB service wouldn't start locally
Installed MongoDB Community Server on Windows, but the service failed with **Error 1053: "The service did not respond to the start or control request in a timely fashion."**

**Diagnosis steps:**
- Ran `mongod.exe` directly (bypassing the Windows service) to see the real error instead of the generic timeout
- No log file was even being created — meaning the process was failing before it could log anything
- Checked `$LASTEXITCODE` after the failed run → got `-1073741511`, which is Windows' `STATUS_DLL_NOT_FOUND` (0xC0000135)

**What I tried:**
- Confirmed folders/permissions were fine (`Test-Path` on data/log dirs → both `True`)
- Installed the Visual C++ Redistributable (x64), since MongoDB depends on it — confirmed installed via registry check, but the error persisted
- Checked Windows Event Viewer for a clearer error — nothing useful logged
- Did a clean uninstall + reinstall of MongoDB, running the installer **as Administrator** this time (`msiexec /i` from an elevated PowerShell) — still failed with the same "insufficient privileges" message even fully elevated

**Root cause (suspected):** Windows Defender or antivirus silently interfering with `mongod.exe` (a known issue with MongoDB on Windows). Rather than keep chasing this indefinitely, I pivoted to a cloud database instead.

### Fix: Switched to MongoDB Atlas (cloud)
Free-tier Atlas cluster — no local install needed, and it's what I'd need for deployment eventually anyway, so this wasn't really a step backward.

### Issue 2: `.env` variable name typo
After switching to Atlas, got: `The "uri" parameter to openUri() must be a string, got "undefined"`.

**Cause:** My `.env` file had `MONGODB_URI`, but the code (`config/db.js`) reads `process.env.MONGO_URI` — no "DB". Since the names didn't match exactly, it silently returned `undefined` instead of erroring on a missing file.

**Lesson:** environment variable names must match *exactly* between `.env` and the code reading them — no typo tolerance, and errors here can be misleading (says "must be a string" rather than "variable not found").

### Issue 3: DNS SRV lookup failure connecting to Atlas
Next error: `querySrv ECONNREFUSED _mongodb._tcp.cluster0.xxxxx.mongodb.net`

**Diagnosis:** The `mongodb+srv://` connection format requires a DNS SRV record lookup. Tested manually:

This succeeded using Google's DNS (`8.8.8.8`) explicitly, confirming the SRV record itself was fine — the problem was with my system's *default* DNS resolver (likely ISP-related) not supporting this lookup type properly.

**Fix attempt 1:** Changed Windows network adapter DNS settings to `8.8.8.8` / `8.8.4.4` manually. This worked immediately after — but broke again after a system restart in a later session (Node still couldn't resolve it, even though `nslookup` from the command line could).

**Fix attempt 2 (the one that stuck):** Rather than keep debugging *why* Node's DNS resolution behaved differently from the command line's, I sidestepped the SRV lookup entirely by switching to Atlas's **standard connection string** format (listing the three shard hostnames directly with a `replicaSet` parameter) instead of `mongodb+srv://`. This requires no SRV DNS lookup at all.

### Issue 4: Authentication failure
Got `bad auth: authentication failed` after fixing the connection string. Turned out I'd left the literal placeholder text `<db_password>` in my `.env` file instead of my actual database user password — an easy copy-paste mistake when working with Atlas's connection string template.

**Lesson:** always double check placeholder brackets (`<...>`) get *replaced*, not just filled around.

### Key takeaways
- When a tool fails silently (no error, just exits), check the **exit code** — it often reveals more than the tool's own logging does
- Cloud/managed services (Atlas) can be genuinely faster to get working than local installs, especially on Windows where service/permission issues are common
- Error messages can be misleading (e.g., "must be a string" really meant "env var name typo") — always verify the actual values being used, not just the error text
- When debugging network issues, test with a command-line tool (`nslookup`) *and* from within the actual failing application — they can behave differently