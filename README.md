# Krishi Saathi 🌾

Krishi Saathi is a farmer-focused agricultural platform designed to help farmers make informed decisions about crop selection, market prices, and selling opportunities.

The platform provides access to government-reported mandi prices, historical price trends, mandi comparisons, nearby agricultural markets, and crop-related insights based on agricultural inputs.

## Live Application

**Deployed Application:** https://krishi-mandi-p068.onrender.com/

**GitHub Repository:** https://github.com/Jagjit790/Krishi-mandi

## Features

- **Mandi Prices:** View government-reported mandi prices by selecting a crop and district.
- **Historical Price Trends:** Explore price variations using available market records.
- **Mandi Comparison:** Compare reported prices across different mandis.
- **Your Crops:** Automatically save searched crops and revisit previously searched crop-district combinations.
- **Nearby Markets:** Discover agricultural markets based on location.
- **Crop Suggestions:** Get crop recommendations based on agricultural inputs such as soil type and season.
- **Smart Mandi Finder:** Explore mandi options and related market information.
- **Location Detection:** Detect the user's district using browser geolocation.
- **User Authentication:** Register and log in using the farmer authentication system.
- **Farmer Profile:** View and manage farmer profile information.

## Technology Stack

### Frontend
- Next.js 16
- React 19
- JavaScript
- Tailwind CSS 4

### Backend
- Next.js API Routes
- Node.js

### Database
- MongoDB Atlas
- Mongoose

### External Services and APIs
- **data.gov.in:** Government-reported agricultural market price data.
- **Cloudflare Workers:** Secure proxy for government API requests.
- **LocationIQ:** Location and geocoding services.
- **OpenStreetMap-based services:** Location and map-related functionality.

## System Architecture

Krishi Saathi follows a client-server architecture.

1. Users interact with the application through the Next.js frontend.
2. The frontend sends requests to Next.js API routes.
3. Backend API routes process requests and communicate with MongoDB or external services.
4. The mandi price API communicates with a Cloudflare Worker.
5. The Cloudflare Worker forwards authorized requests to the data.gov.in API.
6. MongoDB stores farmer information and searched crop records.
7. The backend returns processed responses to the frontend for display.

## Project Structure

```text
Krishi-mandi/
│
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── login/
│   │   │   ├── me/
│   │   │   ├── send-otp/
│   │   │   └── signup/
│   │   │
│   │   ├── crop-suggestions/
│   │   ├── crops/
│   │   │   ├── save-search/
│   │   │   └── searched/
│   │   ├── location-district/
│   │   ├── mandi-crops/
│   │   ├── mandi-prices/
│   │   │   └── test/
│   │   └── mandi-routes/
│   │
│   ├── Components/
│   │   ├── FarmerWelcomeBanner.js
│   │   ├── Navbar.js
│   │   └── Reveal.js
│   │
│   ├── context/
│   │   └── AuthContext.js
│   │
│   ├── crop-suggestions/
│   ├── login/
│   ├── mandi-prices/
│   │   ├── Components/
│   │   │   ├── CropSelector.js
│   │   │   ├── LocationSelector.js
│   │   │   ├── MandiComparison.js
│   │   │   ├── MarketRecords.js
│   │   │   ├── PriceOverview.js
│   │   │   └── PriceTrendChart.js
│   │   ├── MandiPriceSearch.js
│   │   └── page.js
│   │
│   ├── profile/
│   ├── signup/
│   ├── smart-mandi-finder/
│   ├── your-crops/
│   ├── globals.css
│   ├── layout.js
│   └── page.js
│
├── lib/
│   ├── constants/
│   │   └── districts.js
│   ├── models/
│   │   ├── Farmer.js
│   │   └── SearchedCrop.js
│   ├── crop-data.js
│   ├── crop-suggestions.js
│   └── mongodb.js
│
├── public/
├── .gitignore
├── AGENTS.md
├── eslint.config.mjs
├── jsconfig.json
├── next.config.mjs
├── package.json
├── package-lock.json
└── README.md
```

*Generated build files, dependencies, and local environment files are excluded from this structure.*

## Prerequisites

Make sure the following are installed or configured:

- Node.js
- npm
- Git
- MongoDB Atlas account or a configured MongoDB database
- Cloudflare account for the government API proxy
- LocationIQ API access

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Jagjit790/Krishi-mandi.git
```

### 2. Navigate to the project directory

```bash
cd Krishi-mandi
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env.local` file in the project's root directory.

Add the following configuration:

```env
# MongoDB Configuration
MONGODB_URI=your_mongodb_connection_string

# Government API Proxy Configuration
GOV_PROXY_URL=https://your-cloudflare-worker.workers.dev
GOV_PROXY_SECRET=your_proxy_secret

# Location Services
LOCATIONIQ_API_KEY=your_locationiq_api_key
```

Replace the placeholder values with your actual credentials.

**Important:** Never commit `.env.local`, API keys, database connection strings, or other secrets to GitHub.

### 5. Configure Cloudflare Worker

The Cloudflare Worker acts as a secure proxy between the Next.js backend and the data.gov.in government API.

Configure the following Worker environment secrets:

```env
DATA_GOV_API_KEY=your_data_gov_api_key
DATA_GOV_RESOURCE_ID=your_resource_id
PROXY_SECRET=your_proxy_secret
```

The `PROXY_SECRET` must match the `GOV_PROXY_SECRET` configured in the Next.js application.

The government API key and resource ID should remain in the Worker configuration and should not be exposed to the frontend.

## Run Locally

After installing dependencies and configuring environment variables, start the development server:

```bash
npm run dev
```

Open the application in your browser:

http://localhost:3000

## Available API Routes

| API Endpoint | Method | Description |
|---|---|---|
| `/api/auth/signup` | POST | Register a farmer |
| `/api/auth/login` | POST | Authenticate a farmer |
| `/api/auth/send-otp` | POST | Send an OTP |
| `/api/auth/me` | GET | Retrieve authentication-related farmer information |
| `/api/mandi-prices` | GET | Retrieve mandi price records |
| `/api/mandi-crops` | GET | Retrieve available crops for a district |
| `/api/location-district` | GET | Identify a district using coordinates |
| `/api/mandi-routes` | GET | Retrieve mandi route information |
| `/api/crop-suggestions` | POST | Generate crop suggestions |
| `/api/crops/save-search` | POST | Save or update a searched crop |
| `/api/crops/searched` | GET | Retrieve saved crop searches |
| `/api/crops/searched` | DELETE | Delete a saved crop search |

## Available Scripts

| Command | Description |
|---|---|
| `npm install` | Install project dependencies |
| `npm run dev` | Start the development server |
| `npm run build` | Build the production application |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint checks |

## Deployment

The application is deployed using **Render**.

Live application:

https://krishi-mandi-p068.onrender.com/

The production deployment requires the appropriate environment variables to be configured in Render.

The Cloudflare Worker must also be deployed and configured with the required government API credentials and proxy secret.

## Contributors
- Jagjit Singh - [https://github.com/Jagjit790]
- Mohit Beetan - [https://github.com/MohitBeetan]
- Alok Kumar - [https://github.com/Alokkumar12345]
- Abhishek Jadon -[https://github.com/Abhishek99267]

## Future Improvements

- Expand agricultural market coverage.
- Improve crop recommendation capabilities.
- Introduce additional historical market analytics.
- Enhance farmer-specific insights and notifications.

## License

This project was developed for academic purposes.
