// cypress/e2e/maps_scrape_final.cy.js
// FINAL VERSION: Always clicks to open sidebar, extracts from tel: links (proven to work)

const mapUrl = 'https://www.google.com/maps/search/coaching+centers+in+bangalore/@12.8656314,77.5563835,12z?entry=ttu&g_ep=EgoyMDI1MTAyNy4wIKXMDSoASAFQAw%3D%3D';
const MAX_PLACES_TO_PROCESS = 200;

describe('Google Maps Coaching Centers Scraper - Final', () => {
  it('Clicks each place, extracts from sidebar tel: links, exports all to CSV automatically', () => {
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
    cy.wait(5000);

    // Scroll to load all places
    console.log('📜 Scrolling to load all places...');
    for (let i = 0; i < 30; i++) {
      cy.get('div[role="feed"]').scrollTo('bottom', { duration: 800 }).wait(1500);
    }
    cy.wait(5000);

    // Find articles using multiple selectors (like test_steps.cy.js)
    cy.get('body').then($body => {
      let articles = [];
      const selectors = [
        'div[role="feed"] [role="article"]',
        '[role="article"]',
        'div[role="feed"] > div > div',
      ];
      
      for (const selector of selectors) {
        const $found = $body.find(selector);
        if ($found.length > 0) {
          articles = Array.from($found).slice(0, MAX_PLACES_TO_PROCESS);
          console.log(`✓ Found ${articles.length} articles with selector: ${selector}`);
          cy.log(`Found ${articles.length} articles`);
          break;
        }
      }
      
      if (articles.length === 0) {
        console.log('❌ No articles found!');
        cy.log('❌ No articles found');
        return;
      }

      // Process each article - ALWAYS CLICK to open sidebar
      cy.wrap(articles).each(($article, index) => {
        console.log(`\n🔷🔷🔷 PROCESSING PLACE ${index + 1}/${articles.length} 🔷🔷🔷`);
        cy.log(`Processing place ${index + 1}`);
        
        // Get name from list view first
        cy.wrap($article).then(() => {
          const articleText = Cypress.$($article).text();
          const lines = articleText.split('\n').map(s => s.trim()).filter(Boolean);
          let name = lines[0] || `Place ${index + 1}`;
          name = name.replace(/^Sponsored\s*/i, '').split(/\s*\d+\.\d+\s*\(/)[0].trim();
          cy.wrap(name).as(`name_${index}`);
          console.log(`  Name from list: "${name}"`);
        });
        
        // Scroll and click to open sidebar
        cy.wrap($article).scrollIntoView({ duration: 500 }).wait(500);
        cy.wrap($article).click({ force: true }).wait(5000);
        
        // Extract phone from sidebar tel: links (proven to work in test_steps.cy.js)
        cy.get('body').then($body => {
          const $telLinks = $body.find('a[href^="tel:"]');
          console.log(`  Found ${$telLinks.length} tel: links in sidebar`);
          
          let phone = null;
          if ($telLinks.length > 0) {
            $telLinks.each((i, link) => {
              if (phone) return false;
              const href = Cypress.$(link).attr('href');
              const match = href.match(/tel:([+\d\s-]+)/);
              if (match) {
                let candidate = match[1].replace(/[\s-+]/g, '');
                if (candidate.startsWith('91') && candidate.length === 12) {
                  candidate = candidate.substring(2);
                }
                if (candidate.startsWith('0') && candidate.length === 11) {
                  candidate = candidate.substring(1);
                }
                if (candidate.length === 10 && /^\d+$/.test(candidate)) {
                  phone = candidate;
                  console.log(`  ✓✓✓ Found phone: ${phone}`);
                  return false;
                }
              }
            });
          }
          
          // Check website from sidebar
          const sidebarText = $body.text();
          const hasWebsite = /https?:\/\/[^\s]+/i.test(sidebarText) ||
                           /\bwww\.[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/i.test(sidebarText) ||
                           /\b[a-zA-Z0-9.-]+\.(com|org|net|in|co\.in|edu)[^\w]/i.test(sidebarText) ||
                           /Visit site/i.test(sidebarText);
          
          // Get name
          cy.get(`@name_${index}`).then(name => {
            // Add to CSV if phone found and NO website
            if (phone && phone.length === 10 && name.length >= 3) {
              cy.get('@csvData').then(data => {
                const exists = data.some(item => item.mobile === phone);
                if (!exists && !hasWebsite) {
                  data.push({ name, mobile: phone, hasWebsite: hasWebsite });
                  cy.wrap(data).as('csvData');
                  console.log(`  🎉🎉🎉 ADDED: "${name}" - ${phone}`);
                  cy.log(`✓ Added: ${name} - ${phone}`);
                } else {
                  console.log(`  ⚠ SKIPPED: "${name}" (${hasWebsite ? 'has website' : 'duplicate'})`);
                }
              });
            } else {
              console.log(`  ⚠ SKIPPED: "${name}" (${phone ? 'has website' : 'no phone'})`);
            }
          });
          
          // Close sidebar
          cy.get('body').type('{esc}').wait(1000);
        });
      });
    });

    // Export to CSV automatically
    cy.wait(3000);
    cy.get('@csvData').then(csvData => {
      console.log(`\n=== FINAL SUMMARY: ${csvData.length} records ===`);
      
      // Deduplicate
      const uniqueData = [];
      const seenPhones = new Set();
      csvData.forEach(item => {
        if (!seenPhones.has(item.mobile)) {
          seenPhones.add(item.mobile);
          uniqueData.push(item);
        }
      });
      
      console.log(`After deduplication: ${uniqueData.length} unique records`);
      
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
        console.log(`\n=== ✅ CSV FILE CREATED: ${csvFileName} ===`);
        console.log(`Total records: ${filteredData.length} (places with phone but NO website)`);
        cy.log(`CSV created: ${csvFileName} with ${filteredData.length} records`);
      });
    });
  });
});

