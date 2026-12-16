
# Medicore

**A browser-based medicine shop inventory and sales management system with personalized demand predictions.**

Medicore helps medicine shops manage inventory, record sales, monitor stock, and estimate future medicine demand.

## Features

- **Dashboard** — Overview of sales, revenue, profit, and inventory.
- **Inventory Management** — Add, edit, and manage medicines with brand and generic names.
- **Packaging Conversion** — Manage tablets, strips, boxes, and other units while storing stock in the smallest base unit.
- **Sales Management** — Record medicine sales and automatically update inventory.
- **Demand Predictions** — Estimate medicine demand using pretrained models and locally personalized learning.
- **Offline Storage** — Keep inventory, sales history, and personalized models in the browser.
- **Installable PWA** — Install Medicore on supported mobile and desktop devices directly from the browser.
- **Offline Support** — Access the app and cached prediction models without an internet connection after the initial online visit.

## Technology Stack

- Angular 22
- TypeScript
- Tailwind CSS
- Dexie.js
- IndexedDB
- Progressive Web App (PWA)

## How It Works

Medicore uses a local-first architecture.

- Inventory and sales data are stored in the browser using IndexedDB.
- Medicine quantities are stored in their smallest base units.
- Packaging units are converted before inventory or sales data is saved.
- Pretrained prediction models are provided as static JSON files.
- Personalized prediction models are trained using the user's own sales history and stored locally.

**Privacy:** Personal inventory, sales history, and personalized models are not uploaded to a central server.

## Getting Started

### Requirements

- Node.js
- npm

### Installation

Clone the repository:

```bash
git clone https://github.com/tetumer/Medicore.git
```

Navigate to the project directory:

```bash
cd Medicore
```

Install dependencies:

```bash
npm install
```

### Development Server

Start the local development server:

```bash
npx ng serve
```

Open your browser at:

```text
http://localhost:4200/
```

The application automatically reloads when source files change.

## Production Build

Build the application:

```bash
npx ng build
```

The production files are generated in:

```text
dist/medicore/
```

## Progressive Web App (PWA)

Medicore can be installed as a Progressive Web App on supported devices.

### Installation

- Open the deployed website using HTTPS.
- On mobile, use the browser's **Install app** or **Add to Home Screen** option.
- On desktop, use the browser's install option when available.

### Offline Usage

- Visit Medicore online at least once.
- Allow the service worker to install and cache the application resources.
- Once cached, open Medicore without an internet connection.
- Inventory and sales data remain stored locally using IndexedDB.
- Cached prediction models remain available offline.

An internet connection is required for the initial visit and application updates.

## Project Structure

```text
src/
└── app/
    ├── core/
    │   └── services/
    │       ├── database.ts
    │       └── prediction.ts
    └── features/
        ├── dashboard/
        ├── inventory/
        ├── sales/
        └── predictions/

public/
└── models/
    ├── busy_matrix.json
    ├── class_regression.json
    ├── mix_matrix.json
    ├── regression_model.json
    └── seasonal_factor.json
```

## Deployment

Medicore is designed to run as a static web application and can be hosted using GitHub Pages or another static hosting provider.

No backend server or central database is required.

## License

No license has been specified yet.
