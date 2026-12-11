const path = require('path');

require('dotenv').config({
  path: path.resolve(__dirname, '../../.env'),
  quiet: true,
});

const mongoose = require('mongoose');
const { connectDatabase } = require('../../src/config/database');

const TEST_DATABASE_NAME = 'event_ticket_test';

function databaseNameFromUri(uri) {
  try {
    return decodeURIComponent(new URL(uri).pathname.replace(/^\/+/, '').split('/')[0]);
  } catch {
    throw new Error('MongoDB test URI is invalid; connection details are suppressed.');
  }
}

async function disconnectAfterFailure() {
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
    } catch {
      throw new Error('Could not close the failed test database connection.');
    }
  }
}

async function connectTestDatabase() {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Test database setup requires NODE_ENV=test.');
  }

  const testUri = process.env.MONGODB_TEST_URI;
  if (!testUri || databaseNameFromUri(testUri) !== TEST_DATABASE_NAME) {
    throw new Error('MONGODB_TEST_URI must target event_ticket_test.');
  }

  try {
    await connectDatabase();
  } catch {
    await disconnectAfterFailure();
    throw new Error('Could not connect to event_ticket_test; connection details are suppressed.');
  }

  if (mongoose.connection.name !== TEST_DATABASE_NAME) {
    await disconnectAfterFailure();
    throw new Error('Refusing to use a database other than event_ticket_test.');
  }

  try {
    await mongoose.connection.db.admin().command({ ping: 1 });
  } catch {
    await disconnectAfterFailure();
    throw new Error('Could not verify event_ticket_test; connection details are suppressed.');
  }

  return mongoose.connection;
}

async function deleteTestUsers(User, emailPrefix) {
  if (mongoose.connection.name !== TEST_DATABASE_NAME) {
    throw new Error('Refusing test cleanup outside event_ticket_test.');
  }

  const escapedPrefix = emailPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await User.deleteMany({ email: new RegExp(`^${escapedPrefix}`) });
}

async function closeTestDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  if (mongoose.connection.name !== TEST_DATABASE_NAME) {
    throw new Error('Refusing to close a connection to an unexpected database.');
  }

  await mongoose.disconnect();
}

module.exports = {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
};
