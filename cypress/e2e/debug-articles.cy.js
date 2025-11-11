describe('Debug Articles', () => {
  it('Checks if articles are found', () => {
    const mapUrl = 'https://www.google.com/maps/search/coaching+centers+in+bangalore/@12.8656314,77.5563835,12z?entry=ttu&g_ep=EgoyMDI1MTAyNy4wIKXMDSoASAFQAw%3D%3D';
    cy.visit(mapUrl, { timeout: 60000 });
    cy.wait(10000);
    cy.get('body').then($body => {
      const articles1 = $body.find('div[role="feed"] [role="article"]');
      const articles2 = $body.find('[role="article"]');
      const articles3 = $body.find('div[role="feed"] > div > div');
      cy.log(`Selector 1 (div[role="feed"] [role="article"]): ${articles1.length}`);
      cy.log(`Selector 2 ([role="article"]): ${articles2.length}`);
      cy.log(`Selector 3 (div[role="feed"] > div > div): ${articles3.length}`);
      if (articles1.length > 0) {
        const firstText = Cypress.$(articles1[0]).text();
        cy.log(`First article text (first 200 chars): ${firstText.substring(0, 200)}`);
        const phoneMatch = firstText.match(/(0\d{5}\s+\d{5})/);
        if (phoneMatch) {
          cy.log(`✅ FOUND PHONE IN TEXT: ${phoneMatch[0]}`);
        } else {
          cy.log(`❌ No phone pattern found in text`);
        }
      }
    });
  });
});
