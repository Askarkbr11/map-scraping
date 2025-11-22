# Google Maps Coaching Centers Scraper

## Setup (First Time)

If you've cloned this project, follow these steps to set it up:

### Prerequisites
- **Node.js** (version 14 or higher recommended)
  - Check if installed: `node --version`
  - Download from: https://nodejs.org/

### Installation Steps

1. **Navigate to the project directory:**
   ```bash
   cd "map scraping"
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```
   This will install Cypress and all required packages.

3. **Verify installation:**
   ```bash
   npx cypress verify
   ```

That's it! You're ready to run the scraper.

## How to Extract Data

### Quick Start

After setup, simply run:
```bash
npm run scrape
```

Or use the full command:
```bash
npx cypress run --spec "cypress/e2e/maps_scrape.cy.js"
```

### What It Does

1. **Opens Google Maps URL** - Searches for coaching centers in Bangalore
2. **Scrolls through all places** - Loads maximum results (30 scrolls)
3. **Extracts data from each place:**
   - **Phone**: From `span.UsdlK` (list view) OR `button[data-item-id="phone:tel:..."]` (sidebar)
   - **Name**: From `div.qBF1Pd.fontHeadlineSmall` (list view)
   - **Website**: Checks for `a[data-value="Website"]` link
4. **Filters**: Only includes places with phone number AND no website
5. **Exports**: Automatically saves to `coaching-centers-[timestamp].csv`

### Output

The CSV file will be created in the project root directory with format:
```
Name,Mobile
"Believers IAS Academy",9611321616
"Competition Forum",8050011304
...
```

### Running Options

**Headless Mode (Recommended):**
```bash
npm run scrape
```

**Interactive Mode (For Debugging):**
```bash
npm run cypress:open
```
Then click on `maps_scrape.cy.js` in the Cypress Test Runner UI.

### Configuration

- **Max Places**: Change `MAX_PLACES_TO_PROCESS` in `maps_scrape.cy.js` (default: 200)
- **URL**: Edit `mapUrl` in `maps_scrape.cy.js` to scrape different locations

### Requirements

- Node.js installed
- Cypress installed (`npm install` or `npx cypress`)
- Internet connection



