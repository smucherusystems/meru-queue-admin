require('dotenv').config();
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

const USERNAME = 'superadmin';
const PASSWORD = 'Admin@1234';
const FULL_NAME = 'Super Administrator';

async function createAdmin() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  const hash = await bcrypt.hash(PASSWORD, 10);
  console.log('Generated hash:', hash);

  // Verify hash works before inserting
  const verify = await bcrypt.compare(PASSWORD, hash);
  console.log('Hash self-verify:', verify);

  // Delete existing if any, then insert fresh
  await conn.query('DELETE FROM admin_users WHERE username = ?', [USERNAME]);
  await conn.query(
    'INSERT INTO admin_users (username, password_hash, full_name, is_active) VALUES (?, ?, ?, 1)',
    [USERNAME, hash, FULL_NAME]
  );

  // Also fix the original admin
  const adminHash = await bcrypt.hash('demo123', 10);
  await conn.query('UPDATE admin_users SET password_hash = ? WHERE username = ?', [adminHash, 'admin']);
  console.log('✅ superadmin created and admin password reset');
  console.log('Login with:');
  console.log('  username: superadmin  password: Admin@1234');
  console.log('  username: admin       password: demo123');

  await conn.end();
}

createAdmin().catch(console.error);
