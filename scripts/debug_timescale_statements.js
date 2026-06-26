const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
  host: '127.0.0.1',
  port: 5433,
  database: 'fueltracks',
  user: 'postgres',
  password: 'postgres',
  connectionTimeoutMillis: 5000,
});

function splitSql(sql) {
  const statements = [];
  let current = '';
  let insideSingle = false;
  let insideDouble = false;
  let insideDollar = false;
  let dollarTag = null;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (!insideSingle && !insideDouble && ch === '$') {
      const match = sql.slice(i).match(/^\$(\w*)\$/);
      if (match) {
        if (!insideDollar) {
          insideDollar = true;
          dollarTag = match[1];
          current += match[0];
          i += match[0].length - 1;
          continue;
        } else if (match[1] === dollarTag) {
          insideDollar = false;
          dollarTag = null;
          current += match[0];
          i += match[0].length - 1;
          continue;
        }
      }
    }

    if (!insideDollar) {
      if (ch === "'" && !insideDouble) {
        insideSingle = !insideSingle;
      } else if (ch === '"' && !insideSingle) {
        insideDouble = !insideDouble;
      }
    }

    if (!insideSingle && !insideDouble && !insideDollar && ch === ';') {
      statements.push(current + ';');
      current = '';
    } else {
      current += ch;
    }
  }

  if (current.trim()) {
    statements.push(current);
  }
  return statements.map(s => s.trim()).filter(Boolean);
}

(async () => {
  const client = await pool.connect();
  try {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'database', 'timescaledb_migration.sql'), 'utf8');
    const statements = splitSql(sql);
    console.log('Parsed', statements.length, 'statements');
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      console.log('=== STATEMENT', i, '===');
      console.log(stmt.split('\n')[0]);
      try {
        await client.query(stmt);
        console.log('=> success');
      } catch (err) {
        console.log('=> ERROR', err.message);
        break;
      }
    }
  } catch (err) {
    console.error('FATAL', err.message);
  } finally {
    client.release();
    await pool.end();
  }
})();
