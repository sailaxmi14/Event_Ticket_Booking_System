module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  testTimeout: 40000,
  clearMocks: true,
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageDirectory: '<rootDir>/../reports/backend-coverage',
  coverageReporters: ['text', 'html', 'lcov'],
};
