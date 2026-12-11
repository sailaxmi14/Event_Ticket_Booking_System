const mongoose = require('mongoose');

function getDatabaseUri() {
  const isTestEnvironment = process.env.NODE_ENV === 'test';
  const uri = isTestEnvironment
    ? process.env.MONGODB_TEST_URI
    : process.env.MONGODB_URI;

  if (!uri) {
    const variableName = isTestEnvironment
      ? 'MONGODB_TEST_URI'
      : 'MONGODB_URI';
    throw new Error(`${variableName} must be configured`);
  }

  return uri;
}

function connectDatabase() {
  return mongoose.connect(getDatabaseUri());
}

module.exports = { connectDatabase };
