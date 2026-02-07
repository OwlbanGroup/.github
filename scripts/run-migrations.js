/**
 * Database Migration Runner
 * Executes SQL migration scripts for payment infrastructure
 */

const fs = require('fs');
const path = require('path');
const { postgresManager } = require('../database/postgres');
const { logger } = require('../logger');

async function runMigrations() {
  try {
    console.log('🔄 Starting database migrations...');

    // Connect to PostgreSQL
    await postgresManager.connect();
    console.log('✅ Connected to PostgreSQL');

    // Create migrations tracking table
    await postgresManager.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        version TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);

    // Get list of migration files
    const migrationsDir = path.join(__dirname, '../migrations');
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    console.log(`📁 Found ${migrationFiles.length} migration files`);

    // Get already executed migrations
    const executedResult = await postgresManager.query(
      'SELECT version FROM schema_migrations ORDER BY version'
    );
    const executedVersions = new Set(executedResult.rows.map(row => row.version));

    // Execute pending migrations
    let executedCount = 0;
    for (const file of migrationFiles) {
      const version = file.replace('.sql', '');
      
      if (executedVersions.has(version)) {
        console.log(`⏭️  Skipping ${file} (already executed)`);
        continue;
      }

      console.log(`🔧 Executing migration: ${file}`);
      
      const migrationPath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(migrationPath, 'utf8');

      // Execute migration in a transaction
      await postgresManager.transaction(async (client) => {
        // Execute the migration SQL
        await client.query(sql);

        // Record migration
        await client.query(
          'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
          [version, file]
        );
      });

      console.log(`✅ Migration ${file} completed`);
      executedCount++;
    }

    if (executedCount === 0) {
      console.log('✨ Database is up to date - no migrations to run');
    } else {
      console.log(`✅ Successfully executed ${executedCount} migration(s)`);
    }

    // Display current schema version
    const latestResult = await postgresManager.query(
      'SELECT version, name, executed_at FROM schema_migrations ORDER BY executed_at DESC LIMIT 1'
    );

    if (latestResult.rows.length > 0) {
      const latest = latestResult.rows[0];
      console.log(`\n📊 Current schema version: ${latest.version}`);
      console.log(`   Migration: ${latest.name}`);
      console.log(`   Executed: ${latest.executed_at}`);
    }

    await postgresManager.close();
    console.log('\n✅ Migration process completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    logger.error('Migration error:', error);
    
    try {
      await postgresManager.close();
    } catch (closeError) {
      console.error('Error closing connection:', closeError);
    }
    
    process.exit(1);
  }
}

// Run migrations if executed directly
if (require.main === module) {
  runMigrations();
}

module.exports = { runMigrations };
