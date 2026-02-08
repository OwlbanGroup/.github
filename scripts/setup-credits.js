// Script to initialize credit packages in the database

const mongoose = require('mongoose');
const { CreditPackage } = require('../models/credits');

// MongoDB connection string
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dashboard';

const defaultPackages = [
    {
        name: 'Starter Pack',
        credits: 1000,
        price: 10.00,
        currency: 'USD',
        description: 'Perfect for trying out our AI services',
        active: true
    },
    {
        name: 'Professional Pack',
        credits: 5000,
        price: 45.00,
        currency: 'USD',
        description: 'Great for regular users and small teams',
        active: true
    },
    {
        name: 'Business Pack',
        credits: 15000,
        price: 120.00,
        currency: 'USD',
        description: 'Best value for growing businesses',
        active: true
    },
    {
        name: 'Enterprise Pack',
        credits: 50000,
        price: 350.00,
        currency: 'USD',
        description: 'For large-scale AI operations',
        active: true
    },
    {
        name: 'Ultimate Pack',
        credits: 100000,
        price: 600.00,
        currency: 'USD',
        description: 'Maximum credits for power users',
        active: true
    }
];

async function setupCreditPackages() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('Connected to MongoDB');

        // Clear existing packages
        console.log('Clearing existing credit packages...');
        await CreditPackage.deleteMany({});

        // Insert default packages
        console.log('Inserting default credit packages...');
        const packages = await CreditPackage.insertMany(defaultPackages);

        console.log(`\n✅ Successfully created ${packages.length} credit packages:`);
        packages.forEach(pkg => {
            console.log(`  - ${pkg.name}: ${pkg.credits} credits for $${pkg.price}`);
        });

        console.log('\n🎉 Credit packages setup complete!');

    } catch (error) {
        console.error('❌ Error setting up credit packages:', error);
        process.exit(1);
    } finally {
        await mongoose.connection.close();
        console.log('\nMongoDB connection closed');
        process.exit(0);
    }
}

// Run the setup
setupCreditPackages();
