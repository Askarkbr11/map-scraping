// cypress/e2e/maps_scrape.cy.js
// Flow: Open URL -> Click each place -> Check no website + has mobile -> Add to CSV

const mapUrl = 'https://www.google.com/maps/search/coaching+centres+in+Indore/@22.7246417,75.8394887,13z?entry=ttu&g_ep=EgoyMDI1MTEwMi4wIKXMDSoASAFQAw%3D%3D';
const MAX_PLACES_TO_PROCESS = 200; // Process all available places - will export all to CSV automatically

describe('Google Maps Coaching Centers Scraper', () => {
  it('Clicks each place, checks for no website + mobile number, then adds to CSV', () => {
    cy.wrap([]).as('csvData');

    // Step 1: Open the URL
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
    cy.wait(3000);
    
    // Scroll to load ALL places
    // eslint-disable-next-line no-console
    console.log('📜 Scrolling to load ALL available places...');
    
    // Scroll many times to load as many results as possible
    for (let i = 0; i < 30; i++) {
      cy.get('div[role="feed"]').scrollTo('bottom', { duration: 800 }).wait(1500);
    }
    
    cy.wait(3000);
    
    // DEBUG: First, let's scan the entire page for phone numbers to see if they're there
    cy.get('body').then($body => {
      const allText = $body.text();
      // eslint-disable-next-line no-console
      console.log(`\n=== DEBUG: Scanning entire page for phone numbers ===`);
      // eslint-disable-next-line no-console
      console.log(`Total page text length: ${allText.length} chars`);
      
      // Try to find phone patterns in ALL page text
      const phonePattern = /(0\d{5}\s+\d{5})|(0\d{2}\s+\d{3}\s+\d{5})|(0\d{10})|([6-9]\d{9})/g;
      const matches = allText.match(phonePattern);
      if (matches) {
        // eslint-disable-next-line no-console
        console.log(`Found ${matches.length} phone-like patterns on page:`);
        matches.slice(0, 10).forEach((match, i) => {
          // eslint-disable-next-line no-console
          console.log(`  ${i + 1}: "${match}"`);
        });
      } else {
        // eslint-disable-next-line no-console
        console.log('❌ No phone patterns found in page text!');
      }
      
      // Also check for tel: links
      const $telLinks = $body.find('a[href^="tel:"]');
      // eslint-disable-next-line no-console
      console.log(`Found ${$telLinks.length} tel: links on page`);
      if ($telLinks.length > 0) {
        $telLinks.slice(0, 5).each((i, link) => {
          const href = Cypress.$(link).attr('href');
          // eslint-disable-next-line no-console
          console.log(`  tel link ${i + 1}: ${href}`);
        });
      }
    });
    cy.wait(2000);
    
    // Check how many articles are loaded - try multiple selectors
    cy.get('body').then($body => {
      // Try multiple selectors to find articles
      let articles = $body.find('div[role="feed"] [role="article"]');
      if (articles.length === 0) {
        articles = $body.find('[role="article"]');
      }
      if (articles.length === 0) {
        articles = $body.find('div[role="feed"] > div > div');
      }
      
      // eslint-disable-next-line no-console
      console.log(`Total articles found after scrolling: ${articles.length}`);
      cy.log(`📋 Found ${articles.length} articles to process`);
      
      if (articles.length > 0) {
        // eslint-disable-next-line no-console
        console.log(`Found ${articles.length} articles, extracting data...`);
        
        // Use the articles we already found
        const limit = Math.min(articles.length, MAX_PLACES_TO_PROCESS);
        const articlesToProcess = Array.from(articles).slice(0, limit);
        
        // eslint-disable-next-line no-console
        console.log(`✓ Will process ${articlesToProcess.length} articles`);
        cy.log(`✓ Processing ${articlesToProcess.length} articles`);
        
        // Process each article using Cypress each command
        cy.wrap(articlesToProcess).each(($article, index) => {
            // eslint-disable-next-line no-console
            console.log(`\n🔷🔷🔷 PROCESSING PLACE ${index + 1}/${articlesToProcess.length} 🔷🔷🔷`);
            cy.log(`Processing place ${index + 1}`);
            
            cy.wrap($article).scrollIntoView({ duration: 500 }).wait(500);
            
            // STEP 1: Extract DIRECTLY from specific HTML elements (from inspect)
            cy.wrap($article).then(() => {
              let name = null;
              let phoneFromList = null;
              let hasWebsite = false;
              
              // Extract NAME from specific element: div.qBF1Pd.fontHeadlineSmall
              const $nameElement = Cypress.$($article).find('div.qBF1Pd.fontHeadlineSmall, div[class*="fontHeadlineSmall"], h3').first();
              if ($nameElement.length > 0) {
                name = $nameElement.text().trim();
                // eslint-disable-next-line no-console
                console.log(`  Place ${index + 1}: Found name element: "${name}"`);
              }
              
              // Extract PHONE from specific element: span.UsdlK (visible phone number!)
              const $phoneElement = Cypress.$($article).find('span.UsdlK').first();
              if ($phoneElement.length > 0) {
                const phoneText = $phoneElement.text().trim();
                // eslint-disable-next-line no-console
                console.log(`  Place ${index + 1}: Found phone element: "${phoneText}"`);
                
                // Extract phone number (format: "077600 32277" or "096113 21616")
                const phoneMatch = phoneText.match(/(\d{5}\s+\d{5})|(0\d{10})|(\d{10})/);
                if (phoneMatch) {
                  let candidate = (phoneMatch[1] || phoneMatch[2] || phoneMatch[0]).replace(/\s+/g, '');
                  // Remove leading 0 if 11 digits
                  if (candidate.startsWith('0') && candidate.length === 11) {
                    candidate = candidate.substring(1);
                  }
                  if (candidate.length === 10 && /^\d+$/.test(candidate)) {
                    phoneFromList = candidate;
                    // eslint-disable-next-line no-console
                    console.log(`  Place ${index + 1}: ✓✓✓ Extracted phone: ${phoneFromList}`);
                  }
                }
              }
              
              // Check for WEBSITE - ONLY check for actual website button (not Google Maps links!)
              // Only check for a[data-value="Website"] - this is the actual website button
              const $websiteLink = Cypress.$($article).find('a[data-value="Website"]').first();
              if ($websiteLink.length > 0) {
                hasWebsite = true;
                // eslint-disable-next-line no-console
                console.log(`  Place ${index + 1}: Website detected (data-value="Website" button found)`);
              }
              
              // Fallback: Also check text content for website indicators (but NOT Google Maps URLs)
              const articleText = Cypress.$($article).text();
              if (!hasWebsite) {
                // Check for website patterns BUT exclude Google Maps URLs
                const hasWebsitePattern = (/\bwww\.|https?:\/\/|Visit site/i.test(articleText));
                // Make sure it's not just a Google Maps URL
                if (hasWebsitePattern && !articleText.match(/google\.com\/maps/i)) {
                  hasWebsite = true;
                  // eslint-disable-next-line no-console
                  console.log(`  Place ${index + 1}: Website detected (text pattern found)`);
                }
              }
              
              // Fallback: If name not found from specific element, get from text
              if (!name || name.length < 3) {
                const lines = articleText.split('\n').map(s => s.trim()).filter(Boolean);
                for (const line of lines) {
                  if (line.length >= 3 && 
                      !line.match(/^\d+\.\d+/) && // Not rating
                      !line.match(/^\d+\s*(km|m)/i) && // Not distance
                      !line.match(/^(Open|Closed|Closes|Directions|Save|Share)/i) && // Not UI
                      !line.match(/^\d{5}\s+\d{5}$/) && // Not phone number
                      !line.match(/^(Rating|Hours|All filters)/i)) {
                    name = line;
                    break;
                  }
                }
              }
              
              // Clean up name
              if (name) {
                name = name
                  .replace(/^Sponsored\s*/i, '')
                  .replace(/Rating.*Hours.*All filters/gi, '')
                  .replace(/Rating.*Hours/gi, '')
                  .split(/\s*\d+\.\d+\s*\(/)[0]
                  .trim();
              }
              
              if (!name || name.length < 3) {
                name = `Place ${index + 1}`;
              }
              
              return cy.wrap({ name, phoneFromList, hasWebsite, articleText });
            }).then(({ name: extractedName, phoneFromList: extractedPhone, hasWebsite: extractedHasWebsite, articleText }) => {
              // Use extracted values (already extracted from HTML elements)
              let name = extractedName;
              let phoneFromList = extractedPhone;
              let hasWebsite = extractedHasWebsite;
              
              // eslint-disable-next-line no-console
              console.log(`\n=== Place ${index + 1}: ${name} ===`);
              // eslint-disable-next-line no-console
              console.log(`  Place ${index + 1}: Phone from list: ${phoneFromList || 'NOT FOUND'}`);
              // eslint-disable-next-line no-console
              console.log(`  Place ${index + 1}: Has website: ${hasWebsite}`);
              
              // If phone not found from specific element, try regex patterns on text as fallback
              if (!phoneFromList) {
                const phonePatterns = [
                  /(0\d{5}\s+\d{5})/,           // "077600 32277", "096113 21616"
                  /(\d{5}\s+\d{5})/,            // "77600 32277" (without leading 0)
                  /(0\d{10})/,                   // "07760032277" (no space)
                  /([6-9]\d{9})/,                // "7760032277" (10 digits)
                ];
                
                for (let i = 0; i < phonePatterns.length; i++) {
                  const match = articleText.match(phonePatterns[i]);
                  if (match) {
                    let candidate = (match[1] || match[0]).replace(/\s+/g, '');
                    if (candidate.startsWith('0') && candidate.length === 11) {
                      candidate = candidate.substring(1);
                    }
                    if (candidate.length === 10 && /^\d+$/.test(candidate)) {
                      phoneFromList = candidate;
                      // eslint-disable-next-line no-console
                      console.log(`  Place ${index + 1}: ✓✓✓ Found phone from text pattern: ${phoneFromList}`);
                      break;
                    }
                  }
                }
              }
              
              // Use the extracted website value
              const hasWebsiteFromList = hasWebsite;
              
              // Add phone from list if found, otherwise click to get from sidebar
              if (phoneFromList && phoneFromList.length === 10 && name.length >= 3) {
                // Phone found in list view - add directly if no website
                cy.get('@csvData').then(data => {
                  const exists = data.some(item => item.mobile === phoneFromList);
                  if (!exists) {
                    // Add all with phone (website filter applied at CSV export)
                    data.push({ name, mobile: phoneFromList, hasWebsite: hasWebsiteFromList });
                    cy.wrap(data).as('csvData');
                    // eslint-disable-next-line no-console
                    console.log(`\n🎉🎉🎉 SUCCESS - ADDED FROM LIST VIEW 🎉🎉🎉`);
                    // eslint-disable-next-line no-console
                    console.log(`✓✓✓ Place ${index + 1}: "${name}" - Phone: ${phoneFromList} (hasWebsite: ${hasWebsiteFromList})`);
                    // eslint-disable-next-line no-console
                    console.log(`📊 Current CSV count: ${data.length} entries`);
                    cy.log(`✓ Added: ${name} - ${phoneFromList}`);
                  } else {
                    // eslint-disable-next-line no-console
                    console.log(`⚠ Place ${index + 1}: "${name}" - SKIPPED (duplicate)`);
                  }
                });
              } else if (!phoneFromList && !hasWebsiteFromList) {
                // No phone in list - click to open sidebar
                // eslint-disable-next-line no-console
                console.log(`  Place ${index + 1}: No phone in list view, clicking to open sidebar...`);
                cy.wrap($article).scrollIntoView({ duration: 500 }).wait(500);
                cy.wrap($article).click({ force: true }).wait(5000);
              
                // Extract phone from sidebar - USING EXACT STRUCTURE FROM INSPECT
                cy.get('body').then($body => {
                let sidebarPhone = null;
                
                // METHOD 1: Extract from button with data-item-id="phone:tel:..." (MOST RELIABLE - from inspect!)
                const $phoneButtons = $body.find('button[data-item-id^="phone:tel:"]');
                // eslint-disable-next-line no-console
                console.log(`  Place ${index + 1}: Found ${$phoneButtons.length} phone buttons with data-item-id`);
                
                if ($phoneButtons.length > 0) {
                  // Get phone from data-item-id attribute
                  const dataItemId = $phoneButtons.first().attr('data-item-id');
                  // eslint-disable-next-line no-console
                  console.log(`  Place ${index + 1}: data-item-id: ${dataItemId}`);
                  
                  if (dataItemId) {
                    // Extract from "phone:tel:09686665253"
                    const match = dataItemId.match(/phone:tel:(\d+)/);
                    if (match) {
                      let candidate = match[1];
                      // Remove leading 0 if 11 digits
                      if (candidate.startsWith('0') && candidate.length === 11) {
                        candidate = candidate.substring(1);
                      }
                      // Remove country code
                      if (candidate.startsWith('91') && candidate.length === 12) {
                        candidate = candidate.substring(2);
                      }
                      if (candidate.length === 10 && /^\d+$/.test(candidate)) {
                        sidebarPhone = candidate;
                        // eslint-disable-next-line no-console
                        console.log(`  Place ${index + 1}: ✓✓✓ Found phone from button data-item-id: ${sidebarPhone}`);
                      }
                    }
                  }
                  
                  // Also try extracting from button text content ("096866 65253")
                  if (!sidebarPhone) {
                    const buttonText = $phoneButtons.first().text();
                    // eslint-disable-next-line no-console
                    console.log(`  Place ${index + 1}: Button text: "${buttonText}"`);
                    const textMatch = buttonText.match(/(0\d{5}\s+\d{5})/);
                    if (textMatch) {
                      let candidate = textMatch[1].replace(/\s+/g, '');
                      if (candidate.startsWith('0') && candidate.length === 11) {
                        candidate = candidate.substring(1);
                      }
                      if (candidate.length === 10 && /^\d+$/.test(candidate)) {
                        sidebarPhone = candidate;
                        // eslint-disable-next-line no-console
                        console.log(`  Place ${index + 1}: ✓✓✓ Found phone from button TEXT: ${sidebarPhone}`);
                      }
                    }
                  }
                }
                
                // METHOD 2: Extract from tel: links (fallback)
                if (!sidebarPhone) {
                  const $telLinks = $body.find('a[href^="tel:"]');
                  // eslint-disable-next-line no-console
                  console.log(`  Place ${index + 1}: Found ${$telLinks.length} tel: links in sidebar`);
                  
                  if ($telLinks.length > 0) {
                    $telLinks.each((i, link) => {
                      if (sidebarPhone) return false; // Already found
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
                          sidebarPhone = candidate;
                          // eslint-disable-next-line no-console
                          console.log(`  Place ${index + 1}: ✓✓✓ Found phone from tel: link: ${sidebarPhone}`);
                          return false; // break
                        }
                      }
                    });
                  }
                }
                
                // METHOD 2: Extract from visible text in sidebar (the phone is clearly visible!)
                if (!sidebarPhone) {
                  const sidebarText = $body.text();
                  // eslint-disable-next-line no-console
                  console.log(`  Place ${index + 1}: Searching sidebar text (length: ${sidebarText.length})...`);
                  
                  // Pattern to match visible phone format: "096113 21616"
                  const phonePatterns = [
                    /(0\d{5}\s+\d{5})/,           // "096113 21616" (with space)
                    /(0\d{5}\s\d{5})/,            // "096113 21616" (alternative)
                    /(0\d{10})/,                   // "09611321616" (no space)
                    /(0\d{2}\s+\d{3}\s+\d{5})/,   // "096 113 21616"
                    /([6-9]\d{9})/,                // "9611321616" (10 digits)
                  ];
                  
                  for (let i = 0; i < phonePatterns.length; i++) {
                    const match = sidebarText.match(phonePatterns[i]);
                    if (match) {
                      let candidate = (match[1] || match[0]).replace(/\s+/g, '');
                      // Remove leading 0
                      if (candidate.startsWith('0') && candidate.length === 11) {
                        candidate = candidate.substring(1);
                      }
                      // Remove country code
                      if (candidate.startsWith('91') && candidate.length === 12) {
                        candidate = candidate.substring(2);
                      }
                      // Final validation
                      if (candidate.length === 10 && /^\d+$/.test(candidate)) {
                        sidebarPhone = candidate;
                        // eslint-disable-next-line no-console
                        console.log(`  Place ${index + 1}: ✓✓✓ Found phone from sidebar TEXT: ${sidebarPhone} (pattern ${i + 1})`);
                        break;
                      }
                    }
                  }
                  
                  // Log sample of sidebar text for debugging
                  if (!sidebarPhone) {
                    // eslint-disable-next-line no-console
                    console.log(`  Place ${index + 1}: Sidebar text sample (first 500 chars): ${sidebarText.substring(0, 500)}`);
                  }
                }
                
                // Use sidebar phone if found
                const finalPhone = sidebarPhone && sidebarPhone.length === 10 ? sidebarPhone : null;
                
                // Check website from sidebar text - exclude Google Maps URLs!
                const sidebarText = $body.text();
                // Check for website button in sidebar
                const $sidebarWebsiteButton = $body.find('a[data-value="Website"]').first();
                let hasWebsiteFromSidebar = false;
                
                if ($sidebarWebsiteButton.length > 0) {
                  hasWebsiteFromSidebar = true;
                  // eslint-disable-next-line no-console
                  console.log(`  Place ${index + 1}: Website detected in sidebar (button found)`);
                } else {
                  // Check text patterns but exclude Google Maps URLs
                  const hasWebsitePattern = /https?:\/\/[^\s]+/i.test(sidebarText) ||
                                           /\bwww\.[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/i.test(sidebarText) ||
                                           /\b[a-zA-Z0-9.-]+\.(com|org|net|in|co\.in|edu)[^\w]/i.test(sidebarText) ||
                                           /Visit site/i.test(sidebarText);
                  
                  // Make sure it's not just a Google Maps URL
                  if (hasWebsitePattern && !sidebarText.match(/google\.com\/maps/i)) {
                    hasWebsiteFromSidebar = true;
                    // eslint-disable-next-line no-console
                    console.log(`  Place ${index + 1}: Website detected in sidebar (text pattern)`);
                  }
                }
                
                // Add to CSV if phone found and NO website
                if (finalPhone && finalPhone.length === 10 && name.length >= 3) {
                  cy.get('@csvData').then(data => {
                    const exists = data.some(item => item.mobile === finalPhone);
                    if (!exists) {
                      // Add all with phone (website filter applied at CSV export)
                      data.push({ name, mobile: finalPhone, hasWebsite: hasWebsiteFromSidebar });
                      cy.wrap(data).as('csvData');
                      // eslint-disable-next-line no-console
                      console.log(`\n🎉🎉🎉 SUCCESS - ADDED FROM SIDEBAR 🎉🎉🎉`);
                      // eslint-disable-next-line no-console
                      console.log(`✓✓✓ Place ${index + 1}: "${name}" - Phone: ${finalPhone} (hasWebsite: ${hasWebsiteFromSidebar})`);
                      // eslint-disable-next-line no-console
                      console.log(`📊 Current CSV count: ${data.length} entries`);
                      cy.log(`✓ Added: ${name} - ${finalPhone}`);
                    } else {
                      // eslint-disable-next-line no-console
                      console.log(`⚠ Place ${index + 1}: "${name}" - SKIPPED (duplicate)`);
                    }
                  });
                } else {
                  const reasons = [];
                  if (!finalPhone) reasons.push('❌ no mobile found in sidebar');
                  if (finalPhone && finalPhone.length < 10) reasons.push(`mobile too short (${finalPhone.length} digits)`);
                  if (name.length < 3) reasons.push(`name too short (${name.length} chars)`);
                  if (hasWebsiteFromSidebar) reasons.push('has website');
                  // eslint-disable-next-line no-console
                  console.log(`⚠ Place ${index + 1}: "${name}" - SKIPPED (${reasons.join(', ')})`);
                }
                
                // Close sidebar before next item
                cy.get('body').type('{esc}').wait(1000);
                }); // Close body.then for sidebar
              } // Close else (if no phone in list)
            }); // Close collapsedText extraction
          }); // Close each article
      } else {
        // eslint-disable-next-line no-console
        console.log('No articles found, using direct extraction');
      }
    }); // Close body.then

    // Always try direct tel: link extraction after all interactions
    cy.wait(12000); // Give maximum time for all content to load
    cy.get('body').then($body => {
      // Check for any elements that might contain phone numbers
      const $telLinks = $body.find('a[href^="tel:"]');
      const $phoneButtons = $body.find('button[aria-label*="phone"], button[aria-label*="call"], [data-value="Phone"]');
      const $articles = $body.find('[role="article"]');
      
      // eslint-disable-next-line no-console
      console.log(`=== FINAL DIRECT EXTRACTION CHECK ===`);
      // eslint-disable-next-line no-console
      console.log(`Found ${$telLinks.length} tel: links on page`);
      // eslint-disable-next-line no-console
      console.log(`Found ${$phoneButtons.length} phone buttons on page`);
      // eslint-disable-next-line no-console
      console.log(`Found ${$articles.length} articles on page`);
      
      // Log first few tel links for debugging
      if ($telLinks.length > 0) {
        $telLinks.slice(0, 5).each((i, link) => {
          const href = Cypress.$(link).attr('href');
          // eslint-disable-next-line no-console
          console.log(`  tel link ${i + 1}: ${href}`);
        });
      }
      
      // Extract from tel links found on page
      if ($telLinks.length > 0) {
        $telLinks.each((index, link) => {
          const $link = Cypress.$(link);
          const href = $link.attr('href');
          const phoneMatch = href.match(/tel:([+\d\s-]+)/);
          
          if (phoneMatch) {
            const phone = phoneMatch[1].replace(/[\s-]/g, '');
            let name = 'Unknown Name';
            const $article = $link.closest('[role="article"]');
            
            if ($article.length) {
              const articleText = $article.text();
              const lines = articleText.split('\n').map(s => s.trim()).filter(Boolean);
              if (lines.length > 0) {
                name = lines[0]
                  .replace(/^Sponsored\s*/i, '')
                  .split(/\s*\d+\.\d+\s*\(/)[0]
                  .split(/\s*Training centre/)[0]
                  .trim();
              }
              
              const allText = $article.text();
              // Use same strict website detection as main extraction
              const hasWebsite = /https?:\/\/[^\s]+/i.test(allText) ||
                                 /\bwww\.[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/i.test(allText) ||
                                 /\b[a-zA-Z0-9.-]+\.(com|org|net|in|co\.in|edu)[^\w]/i.test(allText);
              
              // eslint-disable-next-line no-console
              console.log(`Direct ${index + 1}: ${name} - phone: ${phone}, hasWebsite: ${hasWebsite}`);
              
              // Normalize phone number (like "1800 313 3434" -> "8003133434")
              let normalizedPhone = phone.replace(/[\s-]/g, '');
              // Remove leading +91
              if (normalizedPhone.startsWith('91') && normalizedPhone.length === 12) {
                normalizedPhone = normalizedPhone.substring(2);
              }
              // Remove leading 0
              if (normalizedPhone.startsWith('0') && normalizedPhone.length === 11) {
                normalizedPhone = normalizedPhone.substring(1);
              }
              
              // Only add if NO website AND has valid phone (10-13 digits)
              if (!hasWebsite && normalizedPhone.length >= 10 && normalizedPhone.length <= 13) {
                cy.get('@csvData').then(data => {
                  const exists = data.some(item => item.mobile === normalizedPhone);
                  if (!exists && name.length >= 3) {
                    data.push({ name, mobile: normalizedPhone, hasWebsite: hasWebsite });
                    cy.wrap(data).as('csvData');
                    // eslint-disable-next-line no-console
                    console.log(`✓ Direct ${index + 1}: ${name} - ${normalizedPhone} (NO website)`);
                  }
                });
              } else {
                const reason = hasWebsite ? 'has website' : `invalid phone (${normalizedPhone.length} digits)`;
                // eslint-disable-next-line no-console
                console.log(`✗ Direct ${index + 1}: ${name} - Skipped (${reason})`);
              }
            } else {
              // If no article found, still add the phone if valid
              if (phone.length >= 10) {
                cy.get('@csvData').then(data => {
                  const exists = data.some(item => item.mobile === phone);
                  if (!exists) {
                    data.push({ name: `Place ${index + 1}`, mobile: phone, hasWebsite: false });
                    cy.wrap(data).as('csvData');
                    // eslint-disable-next-line no-console
                    console.log(`✓ Direct ${index + 1}: Place ${index + 1} - ${phone}`);
                  }
                });
              }
            }
          }
        });
      } else {
        // eslint-disable-next-line no-console
        console.log('=== WARNING: No tel: links found on page ===');
      }
    });

    // Step 4: Always create CSV file
    cy.wait(2000);
    cy.get('@csvData').then(csvData => {
      // eslint-disable-next-line no-console
      console.log(`=== FINAL SUMMARY: ${csvData.length} records ===`);
      
      const uniqueData = [];
      const seenPhones = new Set();
      csvData.forEach(item => {
        if (!seenPhones.has(item.mobile)) {
          seenPhones.add(item.mobile);
          uniqueData.push(item);
        }
      });
      
      // eslint-disable-next-line no-console
      console.log(`After deduplication: ${uniqueData.length} unique records`);
      
      // Filter: only places with mobile AND no website (requirement)
      const withWebsite = uniqueData.filter(item => item.hasWebsite);
      const withoutWebsite = uniqueData.filter(item => !item.hasWebsite);
      const filteredData = uniqueData.filter(item => 
        item.mobile && 
        item.mobile.length >= 10 && 
        !item.hasWebsite  // Only places WITHOUT website
      );
      // eslint-disable-next-line no-console
      console.log(`\n=== EXTRACTION SUMMARY ===`);
      // eslint-disable-next-line no-console
      console.log(`Total with mobile: ${uniqueData.length}`);
      // eslint-disable-next-line no-console
      console.log(`  - With website: ${withWebsite.length} (excluded)`);
      // eslint-disable-next-line no-console
      console.log(`  - WITHOUT website: ${withoutWebsite.length} (included in CSV)`);
      // eslint-disable-next-line no-console
      console.log(`Final CSV will contain: ${filteredData.length} places with phone AND no website`);
      
      // DEBUG: Log sample entries to see what's happening
      if (uniqueData.length > 0) {
        // eslint-disable-next-line no-console
        console.log(`\n=== SAMPLE DATA (first 5 entries) ===`);
        uniqueData.slice(0, 5).forEach((item, i) => {
          // eslint-disable-next-line no-console
          console.log(`  ${i + 1}. Name: "${item.name}", Phone: ${item.mobile}, hasWebsite: ${item.hasWebsite}`);
        });
      }
      
      // If filteredData is empty but uniqueData has entries, log why
      if (filteredData.length === 0 && uniqueData.length > 0) {
        // eslint-disable-next-line no-console
        console.log(`\n⚠️ WARNING: No data in CSV! Reasons:`);
        // eslint-disable-next-line no-console
        console.log(`  - Total entries: ${uniqueData.length}`);
        // eslint-disable-next-line no-console
        console.log(`  - Entries with website: ${withWebsite.length}`);
        // eslint-disable-next-line no-console
        console.log(`  - Entries without website: ${withoutWebsite.length}`);
        // eslint-disable-next-line no-console
        console.log(`  - Entries with valid phone (10+ digits): ${uniqueData.filter(item => item.mobile && item.mobile.length >= 10).length}`);
        
        // Show sample of entries with website
        if (withWebsite.length > 0) {
          // eslint-disable-next-line no-console
          console.log(`\n  Sample entries WITH website (will be excluded):`);
          withWebsite.slice(0, 3).forEach((item, i) => {
            // eslint-disable-next-line no-console
            console.log(`    ${i + 1}. "${item.name}" - ${item.mobile}`);
          });
        }
      }
      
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
        cy.log(`CSV created: ${csvFileName} with ${filteredData.length} records`);
        // eslint-disable-next-line no-console
        console.log(`=== CSV FILE CREATED: ${csvFileName} ===`);
        // eslint-disable-next-line no-console
        console.log(`Total records: ${filteredData.length} (places with mobile but NO website)`);
        // eslint-disable-next-line no-console
        console.log(`(Found ${uniqueData.length} total with mobile numbers)`);
      });
    });
  });
});
