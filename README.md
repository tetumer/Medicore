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
