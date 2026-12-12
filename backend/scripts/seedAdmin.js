const path = require('path');
const mongoose = require('mongoose');
const { connectDatabase } = require('../src/config/database');
const HttpError = require('../src/utils/HttpError');
const {
  seedAdmin,
  validateAdminSeedInput,
} = require('../src/services/adminSeedService');

async function main() {
  require('dotenv').config({
    path: path.resolve(__dirname, '../.env'),
    quiet: true,
  });

  const adminInput = validateAdminSeedInput({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });

  try {
    await connectDatabase();
    const result = await seedAdmin(adminInput);
    console.log(
      result.created
        ? 'Admin account created.'
        : 'Admin account already exists; no changes made.',
    );
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(
      error instanceof HttpError
        ? error.message
        : 'Admin seeding failed; check the database configuration.',
    );
    process.exitCode = 1;
  });
}

module.exports = { main };
