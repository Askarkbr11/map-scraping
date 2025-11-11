// cypress/e2e/test_steps.cy.js
// Step-by-step test to verify each action

const mapUrl = 'https://www.google.com/maps/search/coaching+centers+in+bangalore/@12.8656314,77.5563835,12z?entry=ttu&g_ep=EgoyMDI1MTAyNy4wIKXMDSoASAFQAw%3D%3D';

describe('Step-by-Step Test', () => {
  it('Step 1: Open URL -> Step 2: Click first element -> Step 3: Fetch data -> Step 4: Come back', () => {
    
    // ============================================
    // STEP 1: OPEN URL
    // ============================================
    // eslint-disable-next-line no-console
    console.log('\n=== STEP 1: OPENING URL ===');
    cy.visit(mapUrl, { timeout: 60000 });
    cy.wait(5000);
    
    // Handle consent dialogs
    cy.get('body', { timeout: 10000 }).then(($body) => {
      ['button[aria-label*="Accept"]', 'button[aria-label*="accept"]', 
       'button:contains("Accept all")', 'button:contains("I agree")'].forEach(selector => {
        const $btn = $body.find(selector).first();
        if ($btn.length && $btn.is(':visible')) {
          cy.wrap($btn).click({ force: true }).wait(500);
        }
      });
    });
    
    cy.wait(5000);
    
    // Wait for results feed to load
    cy.get('div[role="feed"]', { timeout: 60000 }).should('exist');
    cy.wait(5000);
    
    // Wait for articles to appear
    cy.get('body').then($body => {
      // Try multiple selectors
      const articles1 = $body.find('div[role="feed"] [role="article"]');
      const articles2 = $body.find('[role="article"]');
      const articles3 = $body.find('div[role="feed"] > div > div');
      
      // eslint-disable-next-line no-console
      console.log(`Articles found: selector1=${articles1.length}, selector2=${articles2.length}, selector3=${articles3.length}`);
    });
    
    // Wait a bit more for articles to load
    cy.wait(5000);
    
    // eslint-disable-next-line no-console
    console.log('✓ STEP 1 COMPLETE: URL opened and feed loaded');
    
    // ============================================
    // STEP 2: CLICK FIRST ELEMENT
    // ============================================
    // eslint-disable-next-line no-console
    console.log('\n=== STEP 2: CLICKING FIRST ELEMENT ===');
    
    // Try to find articles with multiple selectors
    cy.get('body').then($body => {
      let $firstArticle = null;
      
      // Try different selectors
      const selectors = [
        'div[role="feed"] [role="article"]',
        '[role="article"]',
        'div[role="feed"] > div > div',
        'div[role="feed"] a',
      ];
      
      for (const selector of selectors) {
        const $articles = $body.find(selector);
        if ($articles.length > 0) {
          $firstArticle = $articles.first();
          // eslint-disable-next-line no-console
          console.log(`  Found ${$articles.length} elements with selector: ${selector}`);
          break;
        }
      }
      
      if (!$firstArticle || $firstArticle.length === 0) {
        throw new Error('No articles found on page');
      }
      
      return cy.wrap({ article: $firstArticle, articleText: Cypress.$($firstArticle).text() });
    }).then(({ article: $firstArticle, articleText }) => {
        // DEBUG: Log article text to see what we're working with
        // eslint-disable-next-line no-console
        console.log(`  Article text length: ${articleText.length} chars`);
        // eslint-disable-next-line no-console
        console.log(`  Article text (first 300 chars): "${articleText.substring(0, 300)}"`);
        
        // Extract name before clicking - try multiple methods
        let nameBeforeClick = null;
        
        // Method 1: Try to find h3, h2, or title elements within article (most reliable)
        const $titleInArticle = Cypress.$($firstArticle).find('h3, h2, [class*="title"], [data-value="title"], [role="heading"]').first();
        if ($titleInArticle.length > 0) {
          const titleText = $titleInArticle.text().trim();
          // eslint-disable-next-line no-console
          console.log(`  Found title element with text: "${titleText.substring(0, 60)}"`);
          if (titleText && titleText.length >= 3) {
            nameBeforeClick = titleText.split('\n')[0].trim();
            // eslint-disable-next-line no-console
            console.log(`  ✓ Extracted from title element: "${nameBeforeClick}"`);
          }
        } else {
          // eslint-disable-next-line no-console
          console.log(`  No title element found in article`);
        }
        
        // Method 2: Try to find link with text (business name is often in a link)
        if (!nameBeforeClick || nameBeforeClick.length < 3) {
          const $linkInArticle = Cypress.$($firstArticle).find('a[href*="maps"], a[href*="/maps/"], a').first();
          if ($linkInArticle.length > 0) {
            const linkText = $linkInArticle.text().trim();
            // eslint-disable-next-line no-console
            console.log(`  Found link with text: "${linkText.substring(0, 60)}"`);
            if (linkText && linkText.length >= 3 && linkText.length < 200 && !linkText.match(/^(Directions|Save|Share|Website)$/i)) {
              nameBeforeClick = linkText.split('\n')[0].trim();
              // eslint-disable-next-line no-console
              console.log(`  ✓ Extracted from link: "${nameBeforeClick}"`);
            }
          }
        }
        
        // Method 3: Get first non-empty line from article text (fallback)
        if (!nameBeforeClick || nameBeforeClick.length < 3) {
          const lines = articleText.split('\n').map(s => s.trim()).filter(Boolean);
          // eslint-disable-next-line no-console
          console.log(`  Article has ${lines.length} non-empty lines`);
          if (lines.length > 0) {
            // Skip lines that are just ratings, distances, or common UI text
            for (const line of lines) {
              if (line.length >= 5 && 
                  !line.match(/^\d+\.\d+/) && // Not a rating
                  !line.match(/^\d+\s*(km|m|mi)/i) && // Not a distance
                  !line.match(/^(Directions|Save|Share|Website|Call|Closed|Opens)/i) && // Not UI buttons
                  !line.match(/^\d+$/)) { // Not just numbers
                nameBeforeClick = line;
                // eslint-disable-next-line no-console
                console.log(`  ✓ Using first valid line: "${nameBeforeClick.substring(0, 60)}"`);
                break;
              }
            }
            // If still no good line, use first line anyway
            if (!nameBeforeClick && lines.length > 0) {
              nameBeforeClick = lines[0];
              // eslint-disable-next-line no-console
              console.log(`  Using first line (fallback): "${nameBeforeClick.substring(0, 60)}"`);
            }
          }
        }
        
        // Clean up the name
        if (nameBeforeClick) {
          nameBeforeClick = nameBeforeClick
            .replace(/^Sponsored\s*/i, '')
            .split(/\s*\d+\.\d+\s*\(/)[0]
            .split(/\s*Training centre/)[0]
            .split(/\s*Coaching centre/)[0]
            .split(/\s*Closed\s*/i)[0]
            .split(/\s*Opens\s*/i)[0]
            .trim();
        }
        
        // Final validation
        if (!nameBeforeClick || nameBeforeClick.length < 3) {
          nameBeforeClick = 'Unknown';
        }
        
        // Store name for later use
        cy.wrap(nameBeforeClick).as('placeNameBeforeClick');
        
        // eslint-disable-next-line no-console
        console.log(`  Extracted name before click: "${nameBeforeClick}"`);
        
        // Scroll into view
        cy.wrap($firstArticle).scrollIntoView({ duration: 500 }).wait(1000);
        
        // eslint-disable-next-line no-console
        console.log('  Attempting to click article...');
        
        // Click the article
        cy.wrap($firstArticle).click({ force: true }).wait(3000);
        
        // Also try clicking the link/button inside
        cy.wrap($firstArticle).within(() => {
          cy.get('a, button, div[role="button"], h3 a').first({ timeout: 5000 }).then($clickable => {
            if ($clickable && $clickable.length) {
              // eslint-disable-next-line no-console
              console.log('  Clicking clickable element inside article...');
              cy.wrap($clickable).click({ force: true }).wait(3000);
            }
          });
        });
        
        // Wait for sidebar/details panel to appear
        // eslint-disable-next-line no-console
        console.log('  Waiting for sidebar/details panel...');
        cy.wait(5000);
        
        // Check if sidebar appeared and log all possible title elements
        cy.get('body').then($body => {
          const $sidebar = $body.find('[role="main"] [data-section-id], [data-value="Overview"], div[aria-label*="Business"]');
          if ($sidebar.length > 0) {
            // eslint-disable-next-line no-console
            console.log(`  ✓ Sidebar detected: ${$sidebar.length} elements found`);
          } else {
            // eslint-disable-next-line no-console
            console.log('  ⚠ No sidebar detected, but continuing...');
          }
          
          // DEBUG: Log all potential title elements
          const $allH1 = $body.find('h1');
          const $allTitles = $body.find('[data-value="title"], [class*="title"], [class*="Title"]');
          // eslint-disable-next-line no-console
          console.log(`  DEBUG: Found ${$allH1.length} h1 elements, ${$allTitles.length} title elements`);
          
          if ($allH1.length > 0) {
            $allH1.slice(0, 3).each((i, el) => {
              const text = Cypress.$(el).text().trim();
              // eslint-disable-next-line no-console
              console.log(`    h1[${i}]: "${text.substring(0, 60)}"`);
            });
          }
          
          if ($allTitles.length > 0) {
            $allTitles.slice(0, 3).each((i, el) => {
              const text = Cypress.$(el).text().trim();
              // eslint-disable-next-line no-console
              console.log(`    title[${i}]: "${text.substring(0, 60)}"`);
            });
          }
        });
        
        // eslint-disable-next-line no-console
        console.log('✓ STEP 2 COMPLETE: Clicked first element and waited for sidebar');
      });
    
    // ============================================
    // STEP 3: FETCH DATA
    // ============================================
    // eslint-disable-next-line no-console
    console.log('\n=== STEP 3: FETCHING DATA ===');
    
    cy.get('body', { timeout: 20000 }).then($body => {
      // Method 1: Check for tel: links (most reliable)
      const $telLinks = $body.find('a[href^="tel:"]');
      // eslint-disable-next-line no-console
      console.log(`  Found ${$telLinks.length} tel: links on page`);
      
      let phoneNumber = null;
      let placeName = 'Unknown';
      
      if ($telLinks.length > 0) {
        $telLinks.each((i, link) => {
          const href = Cypress.$(link).attr('href');
          // eslint-disable-next-line no-console
          console.log(`    tel link ${i + 1}: ${href}`);
          
          const match = href.match(/tel:([+\d\s-]+)/);
          if (match && !phoneNumber) {
            let candidate = match[1].replace(/[\s-+]/g, '');
            // Remove country code
            if (candidate.startsWith('91') && candidate.length === 12) {
              candidate = candidate.substring(2);
            }
            // Remove leading 0
            if (candidate.startsWith('0') && candidate.length === 11) {
              candidate = candidate.substring(1);
            }
            // Final validation
            if (candidate.length === 10 && /^\d+$/.test(candidate)) {
              phoneNumber = candidate;
              // eslint-disable-next-line no-console
              console.log(`    ✓✓✓ EXTRACTED PHONE: ${phoneNumber}`);
              return false; // break
            }
          }
        });
      }
      
      // Method 2: Extract from page text
      if (!phoneNumber) {
        const allText = $body.text();
        // eslint-disable-next-line no-console
        console.log(`  Page text length: ${allText.length} chars`);
        
        // Try phone patterns
        const patterns = [
          /(0\d{5}\s+\d{5})/,      // "098108 02695"
          /(0\d{2}\s+\d{3}\s+\d{5})/, // "098 108 02695"
          /(0\d{10})/,              // "09810802695"
          /([6-9]\d{9})/,          // Mobile: 10 digits
        ];
        
        for (const pattern of patterns) {
          const match = allText.match(pattern);
          if (match) {
            let candidate = (match[1] || match[0]).replace(/\s+/g, '');
            if (candidate.startsWith('0') && candidate.length === 11) {
              candidate = candidate.substring(1);
            }
            if (candidate.length === 10 && /^\d+$/.test(candidate)) {
              phoneNumber = candidate;
              // eslint-disable-next-line no-console
              console.log(`    ✓✓✓ EXTRACTED PHONE from text: ${phoneNumber}`);
              break;
            }
          }
        }
      }
      
      // Get place name - extract synchronously in the same body context
      cy.get('@placeNameBeforeClick').then(savedName => {
        // eslint-disable-next-line no-console
        console.log(`  Saved name from before click: "${savedName}"`);
        
        // Initialize placeName with saved name
        placeName = savedName || 'Unknown';
        
        // Try to get name from sidebar first (most reliable after clicking)
        cy.get('body').then($body => {
        // Priority 1: Try sidebar title/header (most reliable after clicking)
        // Try all h1 elements first (usually the business name in sidebar)
        const $allH1 = $body.find('h1');
        if ($allH1.length > 0) {
          // Filter h1 elements that look like business names (not too short, not too long)
          $allH1.each((i, el) => {
            const $h1 = Cypress.$(el);
            const h1Text = $h1.text().trim();
            // Business names are usually between 5-100 characters
            if (h1Text.length >= 5 && h1Text.length < 100 && !h1Text.match(/^\d+$/) && !h1Text.match(/^[^a-zA-Z]+$/)) {
              placeName = h1Text.split('\n')[0].trim();
              // Clean up
              placeName = placeName
                .replace(/^Sponsored\s*/i, '')
                .split(/\s*\d+\.\d+\s*\(/)[0]
                .split(/\s*Training centre/)[0]
                .split(/\s*Coaching centre/)[0]
                .trim();
              
              if (placeName.length >= 3) {
                // eslint-disable-next-line no-console
                console.log(`  ✓✓✓ Got name from h1[${i}]: "${placeName}"`);
                return false; // break
              }
            }
          });
        }
        
        // Priority 2: Try data-value="title" or other title selectors
        if (placeName === 'Unknown' || placeName.length < 3) {
          const sidebarSelectors = [
            'h1[data-value="title"]',
            '[data-value="title"]',
            '[role="main"] h1',
            '[role="main"] [class*="title"]',
            'div[class*="fontHeadline"]',
            '[aria-label*="title"]',
          ];
          
          for (const selector of sidebarSelectors) {
            const $title = $body.find(selector).first();
            if ($title.length > 0) {
              const titleText = Cypress.$($title).text().trim();
              if (titleText && titleText.length >= 3 && titleText.length < 200 && !titleText.match(/^\d+$/)) {
                placeName = titleText.split('\n')[0].trim();
                // Clean up
                placeName = placeName
                  .replace(/^Sponsored\s*/i, '')
                  .split(/\s*\d+\.\d+\s*\(/)[0]
                  .split(/\s*Training centre/)[0]
                  .split(/\s*Coaching centre/)[0]
                  .trim();
                
                if (placeName.length >= 3) {
                  // eslint-disable-next-line no-console
                  console.log(`  ✓ Got name from sidebar (${selector}): "${placeName}"`);
                  break;
                }
              }
            }
          }
        }
        
        // Priority 3: Use saved name if still Unknown or too short
        if (!placeName || placeName === 'Unknown' || placeName.length < 3) {
          if (savedName && savedName !== 'Unknown' && savedName.length >= 3) {
            placeName = savedName;
            // eslint-disable-next-line no-console
            console.log(`  ✓ Using saved name from before click: "${placeName}"`);
          }
        }
        
        // Final validation - ensure we have a valid name
        if (!placeName || placeName === 'Unknown' || placeName.length < 3) {
          // Last resort: try from article list
          let $article = null;
          const articleSelectors = [
            'div[role="feed"] [role="article"]',
            '[role="article"]',
            'div[role="feed"] > div > div',
          ];
          
          for (const selector of articleSelectors) {
            const $articles = $body.find(selector);
            if ($articles.length > 0) {
              $article = $articles.first();
              break;
            }
          }
          
          if ($article && $article.length > 0) {
            // Try h3 or link inside article
            const $articleTitle = Cypress.$($article).find('h3, a[href*="maps"], [class*="title"]').first();
            if ($articleTitle.length > 0) {
              const articleTitleText = $articleTitle.text().trim();
              if (articleTitleText && articleTitleText.length >= 3) {
                placeName = articleTitleText.split('\n')[0].trim();
                placeName = placeName
                  .replace(/^Sponsored\s*/i, '')
                  .split(/\s*\d+\.\d+\s*\(/)[0]
                  .split(/\s*Training centre/)[0]
                  .trim();
                // eslint-disable-next-line no-console
                console.log(`  ✓ Last resort: Got name from article: "${placeName}"`);
              }
            }
          }
        }
        
        // Final cleanup - only set to Unknown if truly nothing found
        if (!placeName || placeName.length < 3) {
          // eslint-disable-next-line no-console
          console.log(`  ⚠ Could not extract name, using "Unknown"`);
          placeName = 'Unknown';
        } else {
          // eslint-disable-next-line no-console
          console.log(`  ✓✓✓ Final name extracted: "${placeName}"`);
        }
        }); // Close body.then
      }); // Close placeNameBeforeClick.then
      
      // Log results
      // eslint-disable-next-line no-console
      console.log(`\n  === EXTRACTION RESULTS ===`);
      // eslint-disable-next-line no-console
      console.log(`  Place Name: "${placeName}"`);
      // eslint-disable-next-line no-console
      console.log(`  Phone Number: ${phoneNumber || 'NOT FOUND'}`);
      
      if (phoneNumber) {
        // eslint-disable-next-line no-console
        console.log('\n✓✓✓ STEP 3 COMPLETE: Data extracted successfully!');
        cy.log(`✓ Extracted: ${placeName} - ${phoneNumber}`);
      } else {
        // eslint-disable-next-line no-console
        console.log('\n✗ STEP 3: Phone number not found');
      }
      
      // Store in alias for later
      cy.wrap({ name: placeName, mobile: phoneNumber }).as('extractedData');
    });
    
    // ============================================
    // STEP 4: COME BACK (Close sidebar)
    // ============================================
    // eslint-disable-next-line no-console
    console.log('\n=== STEP 4: COMING BACK (Closing sidebar) ===');
    
    // Click back on the feed or press Escape
    cy.get('div[role="feed"]').first().click({ force: true }).wait(1000);
    
    // Also try pressing Escape key
    cy.get('body').type('{esc}').wait(1000);
    
    // eslint-disable-next-line no-console
    console.log('✓ STEP 4 COMPLETE: Returned to list view');
    
    // Verify we're back
    cy.get('body').then($body => {
      const articles = $body.find('div[role="feed"] [role="article"], [role="article"]');
      // eslint-disable-next-line no-console
      console.log(`  Articles visible after coming back: ${articles.length}`);
      if (articles.length === 0) {
        // eslint-disable-next-line no-console
        console.log('  ⚠ No articles found, but step completed');
      }
    });
    // eslint-disable-next-line no-console
    console.log('\n✓✓✓ ALL STEPS COMPLETE! ✓✓✓');
    
    // Get the extracted data and log it, then save to file
    cy.get('@extractedData').then(data => {
      // eslint-disable-next-line no-console
      console.log('\n=== FINAL DATA ===');
      // eslint-disable-next-line no-console
      console.log(`Name: ${data.name}`);
      // eslint-disable-next-line no-console
      console.log(`Mobile: ${data.mobile || 'NOT FOUND'}`);
      
      // Save to CSV file
      if (data.mobile) {
        const csvContent = `Name,Mobile\n"${data.name}",${data.mobile}`;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
        const csvFileName = `test-steps-result-${timestamp}.csv`;
        
        cy.writeFile(csvFileName, csvContent).then(() => {
          // eslint-disable-next-line no-console
          console.log(`\n✓✓✓ Data saved to: ${csvFileName}`);
          cy.log(`✓ Data saved to: ${csvFileName}`);
        });
      } else {
        // eslint-disable-next-line no-console
        console.log('\n✗ No phone number found - not saving to file');
      }
    });
  });
});

