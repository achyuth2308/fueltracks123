require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
});

async function run() {
  try {
    await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(50) UNIQUE');
    console.log('Column added successfully.');
    // Also set some initial usernames based on email
    await pool.query("UPDATE users SET username = 'superadmin' WHERE email = 'admin@fueltracks.in'");
    await pool.query("UPDATE users SET username = 'abcdealer' WHERE email = 'dealer@abclogistics.com'");
    await pool.query("UPDATE users SET username = 'xyzdealer' WHERE email = 'dealer@xyztransport.com'");
    await pool.query("UPDATE users SET username = 'abcfleet' WHERE email = 'customer@abcfleet.com'");
    console.log('Usernames populated.');
  } catch(e) {
    console.error(e);
  } finally {
    pool.end();
  }
}
run();
