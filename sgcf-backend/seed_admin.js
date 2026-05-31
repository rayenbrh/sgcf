const argon2 = require('argon2');
const mongoose = require('mongoose');

async function main() {
  await mongoose.connect('mongodb://localhost:27017/sgcf');
  const db = mongoose.connection.db;
  const users = db.collection('users');

  await users.deleteOne({ email: 'admin@sgcf.com' });

  const passwordHash = await argon2.hash('Admin@12345');
  await users.insertOne({
    name: 'Admin SGCF',
    email: 'admin@sgcf.com',
    passwordHash,
    role: 'admin',
    isActive: true,
    clientId: null,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  console.log('Admin user created: admin@sgcf.com / Admin@12345');
  await mongoose.disconnect();
}

main().catch(err => { console.error(err); process.exit(1); });
