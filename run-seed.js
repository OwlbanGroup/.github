// Script to seed the database with JPMorgan payment products
// Usage: node run-seed.js <username> <password>

const axios = require('axios');
const productsData = require('./seed-products');

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000';

async function main() {
    try {
        // Get username and password from command line arguments
        const username = process.argv[2];
        const password = process.argv[3];

        if (!username || !password) {
            console.error('Usage: node run-seed.js <username> <password>');
            console.error('Example: node run-seed.js admin admin123');
            process.exit(1);
        }

        console.log('🔐 Logging in...');

        // Login to get auth token
        let token;
        try {
            const loginResponse = await axios.post(`${API_BASE_URL}/api/auth/login`, {
                username,
                password
            });
            token = loginResponse.data.token;
            console.log('✅ Login successful!');
        } catch (error) {
            if (error.response && error.response.status === 400) {
                console.log('❌ Login failed. Attempting to register new user...');

                // Try to register if login fails
                await axios.post(`${API_BASE_URL}/api/auth/register`, {
                    username,
                    password
                });
                console.log('✅ Registration successful!');

                // Login again after registration
                const loginResponse = await axios.post(`${API_BASE_URL}/api/auth/login`, {
                    username,
                    password
                });
                token = loginResponse.data.token;
                console.log('✅ Login successful!');
            } else {
                throw error;
            }
        }

        console.log(`\n📦 Seeding ${productsData.length} products...`);

        // Seed products
        const seedResponse = await axios.post(
            `${API_BASE_URL}/api/products/seed`,
            { products: productsData },
            {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        console.log('✅ Products seeded successfully!');
        console.log(`\n📊 Summary:`);
        console.log(`   Total products: ${seedResponse.data.count}`);
        console.log(`   Message: ${seedResponse.data.message}`);
        console.log(`\n🎉 Database seeding complete!`);
        console.log(`\n🌐 Visit http://localhost:3000/products.html to view the products`);

    } catch (error) {
        console.error('\n❌ Error seeding database:');
        if (error.response) {
            console.error(`   Status: ${error.response.status}`);
            console.error(`   Error: ${JSON.stringify(error.response.data, null, 2)}`);
        } else {
            console.error(`   ${error.message}`);
        }
        process.exit(1);
    }
}

main();
