const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  host: '127.0.0.1',
  port: 5433,
  database: 'fueltracks',
  user: 'postgres',
  password: 'postgres',
  connectionTimeoutMillis: 5000,
});

(async () => {
  const client = await pool.connect();
  try {
    const constraints = await client.query(`
      SELECT conname, contype, pg_get_constraintdef(oid) AS def
      FROM pg_constraint
      WHERE conrelid = 'gps_points'::regclass;
    `);
    console.log('constraints:', JSON.stringify(constraints.rows, null, 2));

    const indexes = await client.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'gps_points';
    `);
    console.log('indexes:', JSON.stringify(indexes.rows, null, 2));

    const hypertable = await client.query(`
      SELECT * FROM timescaledb_information.hypertables WHERE hypertable_name = 'gps_points';
    `);
    console.log('hypertable:', JSON.stringify(hypertable.rows, null, 2));

    const dependencies = await client.query(`
      SELECT relname, relkind
      FROM pg_class
      WHERE oid IN (
        SELECT indepid FROM pg_depend d
        WHERE d.classid = 'pg_class'::regclass
          AND d.refclassid = 'pg_class'::regclass
          AND d.refobjid = 'gps_points'::regclass
      );
    `);
    console.log('dependencies:', JSON.stringify(dependencies.rows, null, 2));

    const tableDef = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'gps_points'
      ORDER BY ordinal_position;
    `);
    console.log('columns:', JSON.stringify(tableDef.rows, null, 2));
  } catch (err) {
    console.error('ERROR', err.message);
    console.error(err.stack);
  } finally {
    client.release();
    await pool.end();
  }
})();
