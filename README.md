# EZ Commerce — DTC E-Commerce Platform Starter

EZ Commerce is a direct-to-consumer (DTC) e-commerce platform built as a monorepo. It features a Next.js storefront client and a Medusa v2 headless commerce backend. It is designed to initially sell sportswear (football jerseys, training kit, accessories) but is architected to scale into other product categories without redesigning the core codebase.

---

## 🎨 Brand & Design Philosophy

EZ Commerce follows a strict editorial identity:
- **Visual Identity**: Bold, high-contrast near-monochromatic style (black ink on white canvas).
- **Core Accent**: Bright orange-red (`--sale`) reserved exclusively for discounted prices, sale badges, and promotions.
- **Button Styling**: Every button is pill-shaped (`rounded-full` / `border-radius: 9999px`) — this is a non-negotiable brand rule.
- **Typography**: Editorial titles with Bebas Neue (`--font-display`) and clean body text with Instrument Sans (`--font-sans`).

---

## ⚡ Tech Stack

| Layer | Technologies |
|---|---|
| **Monorepo** | Turborepo v2, pnpm v11 Workspaces |
| **Storefront App** | Next.js 16.4 (App Router), React 19, Tailwind CSS v4, Lucide & Tabler Icons, Radix UI |
| **Headless Backend** | Medusa v2 (2.25.x), Medusa Dashboard, Medusa Admin SDK |
| **Database** | PostgreSQL v15+ |
| **Integrations** | Cash on Delivery (COD); optional SSLCommerz, Steadfast, SMTP, Google and Facebook login, Sentry |

---

## 📦 Project Structure

```text
ez-commerce/
├── apps/
│   ├── backend/             # Medusa v2 Commerce Server & Admin Panel
│   │   ├── src/
│   │   │   ├── admin/       # Dashboard UI widgets & custom pages
│   │   │   ├── api/         # File-based custom routes (/admin and /store)
│   │   │   ├── modules/     # Custom business modules (Models, Service, Migrations)
│   │   │   └── workflows/   # Custom multi-step Medusa workflows
│   │   └── medusa-config.ts # Core backend server configuration
│   │
│   ├── storefront/          # Next.js Customer Storefront
│   │   ├── src/
│   │   │   ├── app/         # Dynamic [countryCode] regional routing
│   │   │   ├── components/  # ui/ (shadcn primitives) & shared/ UI components
│   │   │   ├── feature/     # Page-specific feature layouts (home, shop, checkout, account)
│   │   │   └── lib/
│   │   │       ├── data/    # Server Actions containing Medusa SDK calls
│   │   │       └── config.ts# Medusa SDK client instance
│   │   └── package.json
│   └── storefront-template/ # Reference template (Read-only)
├── deploy/                  # Docker Compose setup for the live store
├── docs/                    # Project documentation
├── turbo.json               # Turborepo task pipeline configuration
├── pnpm-workspace.yaml      # Monorepo workspaces definition
└── package.json             # Root monorepo scripts & dependencies
```

---

## ✨ Features

### Customer Experience
- **Regional Routing**: Automatic country code prefix routing (e.g., `/bd/shop`), with region detection in `src/proxy.ts`.
- **Product Discovery**: Clean homepage layout featuring hero banners, grid carousels, category collections, global search, filtering, and sorting.
- **Shopping Cart**: Fully functional cart management with support for promo/coupon discount codes.
- **Multi-Step Checkout**: Guest or registered user checkout flows, with Cash on Delivery and optional SSLCommerz online payment (bKash, Nagad, Rocket, cards).
- **Customer Accounts**: Secure customer authentication (plus optional Google and Facebook login on web), order history, package tracking, self-service cancel/returns, addresses, verified-purchase reviews, and account-synced wishlists.

### Merchant & Admin Panel
- **Medusa v2 Admin Dashboard**: Built-in visual interface for processing orders, adding/editing products, customizing regions, and tracking customers.
- **Custom Admin Pages**: Store content, messages, reviews, online payments and newsletter, plus Steadfast and payment boxes on the order page.

---

## 🚀 Getting Started & Setup

### Prerequisites
Make sure you have the following installed locally:
- **Node.js** >= 22.22
- **pnpm** >= 11
- **PostgreSQL** >= 15 (Make sure a PostgreSQL database instance is running)

---

### Step-by-Step Setup

#### 1. Clone the repository and install dependencies
```bash
git clone <repository-url> ez-commerce
cd ez-commerce
pnpm install
```

#### 2. Configure the Backend Environment
Create the `.env` configuration file for the backend server:
```bash
cp apps/backend/.env.template apps/backend/.env
```

Configure `apps/backend/.env` with your PostgreSQL database URL and session secrets:
```env
DATABASE_URL=postgres://postgres@127.0.0.1:5433/medusa-backend
STORE_CORS=http://localhost:8000
ADMIN_CORS=http://localhost:9000,http://localhost:7001
AUTH_CORS=http://localhost:9000,http://localhost:7001
JWT_SECRET=<random-secret-from-openssl-rand-hex-32>
COOKIE_SECRET=<random-secret-from-openssl-rand-hex-32>
```

#### 3. Run Backend Migrations & Seed Data
Create the commerce tables and add the sample data:
```bash
# Navigate to the backend directory
cd apps/backend

# Creates the tables, then adds regions, shipping prices and sample products to an empty database
pnpm medusa db:migrate
```

#### 4. Create an Admin User
Create your administrator account to access the dashboard:
```bash
pnpm medusa user -e admin@example.com -p "<your-password>"
```

#### 5. Start the Backend Server
Start the headless Medusa dev server:
```bash
pnpm dev
```
The server will boot on `http://localhost:9000`. You can access the Admin Dashboard at `http://localhost:9000/app` using your admin credentials.

---

#### 6. Configure the Storefront Client
Navigate to Settings > Publishable API Keys in the Admin Dashboard, copy the API key, and configure the storefront environment:

Create the storefront client environment variables:
```bash
# From the monorepo root directory
cp apps/storefront/.env.template apps/storefront/.env
```

Edit `apps/storefront/.env` to inject the publishable key and the backend URL:
```env
NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_your_publishable_key_here
NEXT_PUBLIC_DEFAULT_REGION=bd
```

---

#### 7. Run the Entire Project
You can spin up both the Next.js Storefront and the Medusa Backend concurrently using the Turborepo root command:
```bash
# From the monorepo root directory
pnpm dev
```

- **Next.js Storefront**: Running at `http://localhost:8000`
- **Medusa Backend Server**: Running at `http://localhost:9000` (Admin panel at `/app`)

---

## 📖 Documentation

- [Store Owner Guide](docs/OWNER-GUIDE.md) — plain-English guide to the custom admin pages and pre-launch checklist
- **[All documentation](docs/README.md)** — start here
- [Project Guide](docs/PROJECT-GUIDE.md) — how the project works, rules and easy mistakes, for developers and new AI sessions
- [To-do List](docs/TODO.md) — what is done, what is left and what to do next
- [SMS Guide](docs/SMS-GUIDE.md) — companies, prices, where SMS is needed and how to build it (not built yet)
- [Google and Facebook Login Setup](docs/SOCIAL-LOGIN-SETUP.md) — how to get the keys, where to put them, and common errors
- [Features Reference](docs/FEATURES.md) — developer guide to every feature, file path, env var, and test suite
- [Production Deployment](deploy/README.md) — Docker Compose, https certificates, and backups

---

## 🚢 Production

The `deploy` folder runs the whole store on one server with Docker Compose, https certificates and database backups. See [deploy/README.md](deploy/README.md).

---

## 🛠️ Main Development Commands

Run these scripts from the monorepo root:

| Command | Action |
|---|---|
| `pnpm dev` | Starts all applications (storefront and backend) concurrently |
| `pnpm build` | Builds all packages and apps for production |
| `pnpm lint` | Runs ESLint analysis across the workspace |
| `pnpm test` | Runs the backend tests (browser tests: `pnpm test:e2e` in `apps/storefront`) |
| `pnpm backend:dev` | Runs only the Medusa backend server |
| `pnpm storefront:dev` | Runs only the Next.js storefront client |
| `pnpm backend:seed` | Adds the sample data again (never on a live store) |
