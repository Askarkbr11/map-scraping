describe('Single Extract Test', () => {
  it('Extracts from first article only', () => {
    const mapUrl = 'https://www.google.com/maps/search/coaching+centers+in+bangalore/@12.8656314,77.5563835,12z?entry=ttu&g_ep=EgoyMDI1MTAyNy4wIKXMDSoASAFQAw%3D%3D';
    cy.visit(mapUrl, { timeout: 60000 });
    cy.wait(8000);
    cy.get('div[role="feed"] [role="article"]', { timeout: 30000 }).first().then($article => {
      const text = $article.text();
      cy.log(`Article text length: ${text.length}`);
      cy.log(`First 500 chars: ${text.substring(0, 500)}`);
      const phoneMatch = text.match(/(0\d{5}\s+\d{5})/);
      if (phoneMatch) {
        cy.log(`✅ Found phone: ${phoneMatch[0]}`);
      } else {
        cy.log(`❌ No phone found`);
      }
    });
  });
});
