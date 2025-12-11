// cypress.config.js
const { defineConfig } = require('cypress');

module.exports = defineConfig({
  e2e: {
    specPattern: 'cypress/e2e/**/*.cy.js',
    supportFile: false,
    video: false,
    viewportWidth: 1366,
    viewportHeight: 850,
    defaultCommandTimeout: 15000,
  },
});








