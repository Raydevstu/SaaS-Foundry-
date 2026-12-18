// node-pg-migrate configuration
/* global process */
export default {
  schemaVersion: '1.0',
  dir: 'db/migrations',
  databaseUrl: process.env.DATABASE_URL,
  migrations: {
    // Run migrations in advisory-locked single transaction
    transactional: true
  }
}