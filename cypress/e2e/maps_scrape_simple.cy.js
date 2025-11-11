// cypress/e2e/maps_scrape_simple.cy.js
// SIMPLIFIED: Direct extraction from visible text where phone "096113 21616" is clearly shown

const mapUrl = 'https://www.google.com/maps/search/coaching+centers+in+bangalore/@12.8656314,77.5563835,12z?entry=ttu&g_ep=EgoyMDI1MTAyNy4wIKXMDSoASAFQAw%3D%3D';
const MAX_PLACES_TO_PROCESS = 200;

describe('Google Maps Coaching Centers Scraper - Simplified', () => {
  it('Extracts name and phone from visible text, exports to CSV automatically', () => {
    cy.wrap([]).as('csvData');

    // Step 1: Open URL
    cy.visit(mapUrl, { timeout: 60000 });
    cy.wait(5000);

    // Handle consent
    cy.get('body', { timeout: 10000 }).then(($body) => {
      ['button[aria-label*="Accept"]', 'button[aria-label*="accept"]'].forEach(selector => {
        const $btn = $body.find(selector).first();
        if ($btn.length && $btn.is(':visible')) {
          cy.wrap($btn).click({ force: true }).wait(500);
        }
      });
    });

    cy.wait(5000);
    cy.get('div[role="feed"]', { timeout: 60000 }).should('exist');
    cy.wait(3000);

    // Scroll to load all places
    console.log('📜 Scrolling to load all places...');
    for (let i = 0; i < 30; i++) {
      cy.get('div[role="feed"]').scrollTo('bottom', { duration: 800 }).wait(1500);
    }
    cy.wait(3000);

    // Find articles - try multiple selectors
    cy.get('body').then($body => {
      let articles = [];
      
      // Try different selectors
      const selectors = [
        'div[role="feed"] [role="article"]',
        '[role="article"]',
      ];
      
      for (const selector of selectors) {
        const $found = $body.find(selector);
        if ($found.length > 0) {
          articles = Array.from($found).slice(0, MAX_PLACES_TO_PROCESS);
          console.log(`✓ Found ${articles.length} articles with selector: ${selector}`);
          break;
        }
      }
      
      if (articles.length === 0) {
        console.log('❌ No articles found!');
        cy.log('❌ No articles found');
        return;
      }

      // Process each article
      cy.wrap(articles).each(($article, index) => {
        console.log(`\n🔷 Processing place ${index + 1}/${articles.length}`);
        
        cy.wrap($article).scrollIntoView({ duration: 500 }).wait(500);
        
        // Extract text from article
        cy.wrap($article).then(() => {
          const articleText = Cypress.$($article).text();
          console.log(`  Text length: ${articleText.length}`);
          
          // Extract name (first non-empty line)
          const lines = articleText.split('\n').map(s => s.trim()).filter(Boolean);
          let name = lines[0] || `Place ${index + 1}`;
          name = name.replace(/^Sponsored\s*/i, '').split(/\s*\d+\.\d+\s*\(/)[0].trim();
          
          console.log(`  Name: "${name}"`);
          
          // Extract phone - match "096113 21616" format
          let phone = null;
          const phonePatterns = [
            /(0\d{5}\s+\d{5})/,     // "096113 21616"
            /(0\d{5}\s\d{5})/,      // "096113 21616" (single space)
            /(0\d{10})/,             // "09611321616"
            /([6-9]\d{9})/,          // "9611321616"
          ];
          
          for (const pattern of phonePatterns) {
            const match = articleText.match(pattern);
            if (match) {
              let candidate = (match[1] || match[0]).replace(/\s+/g, '');
              if (candidate.startsWith('0') && candidate.length === 11) {
                candidate = candidate.substring(1);
              }
              if (candidate.startsWith('91') && candidate.length === 12) {
                candidate = candidate.substring(2);
              }
              if (candidate.length === 10 && /^\d+$/.test(candidate)) {
                phone = candidate;
                console.log(`  ✓ Found phone: ${phone}`);
                break;
              }
            }
          }
          
          // Check website
          const hasWebsite = /https?:\/\/[^\s]+/i.test(articleText) ||
                           /\bwww\.[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/i.test(articleText) ||
                           /\b[a-zA-Z0-9.-]+\.(com|org|net|in|co\.in|edu)[^\w]/i.test(articleText) ||
                           /Visit site/i.test(articleText);
          
          // Add to CSV if phone found and NO website
          if (phone && phone.length === 10 && name.length >= 3) {
            cy.get('@csvData').then(data => {
              const exists = data.some(item => item.mobile === phone);
              if (!exists && !hasWebsite) {
                data.push({ name, mobile: phone, hasWebsite: hasWebsite });
                cy.wrap(data).as('csvData');
                console.log(`  🎉 ADDED: ${name} - ${phone}`);
              } else {
                console.log(`  ⚠ SKIPPED: ${name} (${hasWebsite ? 'has website' : 'duplicate'})`);
              }
            });
          } else {
            console.log(`  ⚠ SKIPPED: ${name} (${phone ? 'has website' : 'no phone'})`);
          }
        });
      });
    });

    // Export to CSV
    cy.wait(2000);
    cy.get('@csvData').then(csvData => {
      console.log(`\n=== FINAL: ${csvData.length} records ===`);
      
      // Deduplicate
      const uniqueData = [];
      const seenPhones = new Set();
      csvData.forEach(item => {
        if (!seenPhones.has(item.mobile)) {
          seenPhones.add(item.mobile);
          uniqueData.push(item);
        }
      });
      
      // Filter: only places with phone AND no website
      const filteredData = uniqueData.filter(item => 
        item.mobile && 
        item.mobile.length >= 10 && 
        !item.hasWebsite
      );
      
      console.log(`Filtered to ${filteredData.length} places with phone AND NO website`);
      
      // Generate CSV
      const csvHeader = 'Name,Mobile\n';
      const csvRows = filteredData.map(item => {
        const escapedName = item.name.replace(/"/g, '""');
        const csvName = escapedName.includes(',') ? `"${escapedName}"` : escapedName;
        return `${csvName},${item.mobile}`;
      }).join('\n');
      
      const csvContent = csvHeader + csvRows;
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
      const csvFileName = `coaching-centers-${timestamp}.csv`;
      
      cy.writeFile(csvFileName, csvContent).then(() => {
        console.log(`=== CSV CREATED: ${csvFileName} ===`);
        console.log(`Total records: ${filteredData.length}`);
        cy.log(`CSV created: ${csvFileName} with ${filteredData.length} records`);
      });
    });
  });
});

