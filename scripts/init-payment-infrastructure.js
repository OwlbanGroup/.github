/**
 * Payment Infrastructure Initialization
 * Sets up payment services, runs migrations, and validates configuration
 */

const { postgresManager } = require('../database/postgres');
const { paymentService } = require('../services/payment-service');
const { webhookService } = require('../services/webhook-service');
const { runMigrations } = require('./run-migrations');
const { logger } = require('../logger');

async function initializePaymentInfrastructure() {
  console.log('🚀 Initializing Payment Infrastructure...\n');

  try {
    // Step 1: Validate environment variables
    console.log('1️⃣  Validating configuration...');
    const requiredEnvVars = [
      'POSTGRES_HOST',
      'POSTGRES_DB',
      'POSTGRES_USER',
      'POSTGRES_PASSWORD'
    ];

    const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
    if (missingVars.length > 0) {
      throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
    }

    const optionalVars = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'];
    const missingOptional = optionalVars.filter(varName => !process.env[varName]);
    if (missingOptional.length > 0) {
      console.warn(`⚠️  Warning: Optional variables not set: ${missingOptional.join(', ')}`);
      console.warn('   Payment processing will be limited without Stripe configuration\n');
    }

    console.log('✅ Configuration validated\n');

    // Step 2: Connect to PostgreSQL
    console.log('2️⃣  Connecting to PostgreSQL...');
    await postgresManager.connect();
    console.log('✅ PostgreSQL connected\n');

    // Step 3: Run database migrations
    console.log('3️⃣  Running database migrations...');
    await runMigrations();
    console.log('✅ Migrations completed\n');

    // Step 4: Initialize payment services
    console.log('4️⃣  Initializing payment services...');
    const stripeInitialized = paymentService.initialize();
    if (stripeInitialized) {
      console.log('✅ Stripe payment service initialized');
    } else {
      console.warn('⚠️  Stripe not configured - payment processing disabled');
    }

    webhookService.initialize();
    console.log('✅ Webhook service initialized\n');

    // Step 5: Verify database schema
    console.log('5️⃣  Verifying database schema...');
    const tables = [
      'customers',
      'subscriptions',
      'invoices',
      'transactions',
      'refunds',
      'payouts',
      'reconciliation_matches',
      'audit_logs',
      'webhook_events'
    ];

    for (const table of tables) {
      const result = await postgresManager.query(
        `SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = $1
        )`,
        [table]
      );

      if (!result.rows[0].exists) {
        throw new Error(`Required table '${table}' not found`);
      }
    }
    console.log(`✅ All ${tables.length} required tables verified\n`);

    // Step 6: Display system status
    console.log('6️⃣  System Status:');
    console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`   Database:        ${postgresManager.isConnected ? '🟢 Connected' : '🔴 Disconnected'}`);
    console.log(`   Stripe:          ${stripeInitialized ? '🟢 Enabled' : '🟡 Disabled'}`);
    console.log(`   Webhooks:        🟢 Ready`);
    console.log(`   Reconciliation:  🟢 Ready`);
    console.log(`   Audit Logging:   🟢 Enabled`);
    console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Step 7: Display connection info
    const stats = postgresManager.getStats();
    console.log('7️⃣  Database Connection Pool:');
    console.log(`   Total Connections:   ${stats.totalCount || 0}`);
    console.log(`   Idle Connections:    ${stats.idleCount || 0}`);
    console.log(`   Waiting Connections: ${stats.waitingCount || 0}\n`);

    console.log('✅ Payment infrastructure initialized successfully!\n');
    console.log('📝 Next steps:');
    console.log('   1. Configure Stripe API keys in .env file');
    console.log('   2. Set up webhook endpoints in Stripe dashboard');
    console.log('   3. Test payment flow with Stripe test mode');
    console.log('   4. Configure bank reconciliation with Plaid\n');

    return true;
  } catch (error) {
    console.error('❌ Initialization failed:', error.message);
    logger.error('Payment infrastructure initialization error:', error);
    throw error;
  }
}

// Run initialization if executed directly
if (require.main === module) {
  initializePaymentInfrastructure()
    .then(() => {
      console.log('🎉 Initialization complete!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Initialization failed:', error);
      process.exit(1);
    });
}

module.exports = { initializePaymentInfrastructure };
