// ============================================================
// PM2 ECOSYSTEM CONFIG
// Phase 4 + 5 of SCALING_ROADMAP.md
//
// Run with: pm2 start ecosystem.config.js
//
// What this does:
// - Starts all 4 PM2 processes in fork mode (single instance per
//   process). Fork mode caps each Node.js process at 1 CPU core,
//   which is correct for our architecture:
//     * tcp-server: parsing-heavy, benefit from dedicated core
//     * api:        REST + Socket.io broadcast (in-process)
//     * writer:     batched DB writes (own event loop)
//     * frontend:   static file serving (negligible CPU)
// - Sets sensible memory limits so a process that starts leaking
//   gets recycled by PM2 instead of taking down the whole EC2.
// - Writes logs to ./logs/ relative to each process cwd.
// ============================================================

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });

// All env vars sourced from .env with safe fallbacks.
// On EC2: DB_PORT=5432, REDIS_PORT=6379 (native installs)
// On local Docker: DB_PORT=5433, REDIS_PORT=6380 (mapped ports)
const COMMON_ENV = {
  NODE_ENV: process.env.NODE_ENV || 'production',

  // --- Service hosts ---
  REDIS_HOST: process.env.REDIS_HOST || '127.0.0.1',
  REDIS_PORT: process.env.REDIS_PORT || '6379',
  DB_HOST:    process.env.DB_HOST    || '127.0.0.1',
  DB_PORT:    process.env.DB_PORT    || '5432',
  DB_NAME:    process.env.DB_NAME    || 'fueltracks',
  DB_USER:    process.env.DB_USER    || 'postgres',
  DB_PASS:    process.env.DB_PASS    || 'postgres',

  // --- JWT ---
  JWT_SECRET:     process.env.JWT_SECRET     || 'fueltracks-dev-secret-change-in-production',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',

  // --- CORS ---
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',

  // --- TCP ports ---
  TCP_PORT:          process.env.TCP_PORT          || '5000',
  AIS140_TCP_PORT:   process.env.AIS140_TCP_PORT   || '5001',
  CONCOX_TCP_PORT:   process.env.CONCOX_TCP_PORT   || '5002',
  TCP_HEALTH_PORT:   process.env.TCP_HEALTH_PORT   || '5050',

  // Phase 1 — Streams tuning
  STREAM_MAXLEN:     process.env.STREAM_MAXLEN     || '1000000',
  STREAM_BATCH_SIZE: process.env.STREAM_BATCH_SIZE || '200',
  STREAM_BLOCK_MS:   process.env.STREAM_BLOCK_MS   || '1000',

  // Phase 5 — connection caps
  TCP_HIGH_WATER:      process.env.TCP_HIGH_WATER      || '50',
  TCP_LOW_WATER:       process.env.TCP_LOW_WATER       || '10',
  TCP_PORT_CAP_BSTPL:  process.env.TCP_PORT_CAP_BSTPL  || '12000',
  TCP_PORT_CAP_AIS140: process.env.TCP_PORT_CAP_AIS140 || '10000',
  TCP_PORT_CAP_CONCOX: process.env.TCP_PORT_CAP_CONCOX || '8000',
  TCP_PER_IMEI_CAP:    process.env.TCP_PER_IMEI_CAP    || '3',

  // Phase 3 — DB pool
  PG_POOL_MAX:              process.env.PG_POOL_MAX              || '50',
  PG_STATEMENT_TIMEOUT_MS:  process.env.PG_STATEMENT_TIMEOUT_MS  || '30000',

  // Phase 4 — writer batching
  WRITER_BATCH_ROWS:   process.env.WRITER_BATCH_ROWS   || '1000',
  WRITER_BATCH_MS:     process.env.WRITER_BATCH_MS     || '1000',
  WRITER_METRICS_PORT: process.env.WRITER_METRICS_PORT || '5060',

  // Consumer groups (Phase 4)
  STREAM_GROUP:       process.env.STREAM_GROUP       || 'fueltracks_broadcaster',
  WRITER_GROUP:       process.env.WRITER_GROUP       || 'fueltracks_writer',
  ALERT_STREAM_GROUP: process.env.ALERT_STREAM_GROUP || 'fueltracks_alert_writer',
};

module.exports = {
  apps: [
    {
      name: 'fueltracks-tcp',
      cwd: path.join(__dirname, 'tcp-server'),
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '512M',
      env: { ...COMMON_ENV },
      out_file: './logs/tcp-out.log',
      error_file: './logs/tcp-error.log',
      merge_logs: true,
    },
    {
      name: 'fueltracks-writer',
      cwd: path.join(__dirname, 'writer'),
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '512M',
      env: { ...COMMON_ENV },
      out_file: './logs/writer-out.log',
      error_file: './logs/writer-error.log',
      merge_logs: true,
    },
    {
      name: 'fueltracks-api',
      cwd: path.join(__dirname, 'backend'),
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '512M',
      env: { ...COMMON_ENV },
      out_file: './logs/api-out.log',
      error_file: './logs/api-error.log',
      merge_logs: true,
    },
    {
      name: 'fueltracks-frontend',
      cwd: path.join(__dirname, 'frontend'),
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '256M',
      env: { ...COMMON_ENV },
      out_file: './logs/frontend-out.log',
      error_file: './logs/frontend-error.log',
      merge_logs: true,
    },
  ],
};
