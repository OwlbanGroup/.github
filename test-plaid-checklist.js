/**
 * Test script for Plaid Production Launch Checklist
 */

const mongoose = require('mongoose');
const { PlaidChecklist, defaultChecklistItems } = require('./plaid-checklist-model');

// Mock MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dashboard-test';

async function testChecklistModel() {
    console.log('Testing Plaid Checklist Model...\n');

    try {
        // Connect to MongoDB
        await mongoose.connect(MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('✓ Connected to MongoDB');

        // Test 1: Create a new checklist
        console.log('\nTest 1: Creating new checklist...');
        const testUserId = new mongoose.Types.ObjectId();

        const checklist = new PlaidChecklist({
            userId: testUserId,
            projectName: 'Test Project',
            plaidProducts: ['auth', 'transactions'],
            environment: 'sandbox',
            items: defaultChecklistItems.map(item => ({
                ...item,
                completed: false,
                completedAt: null,
                notes: ''
            }))
        });

        await checklist.save();
        console.log(`✓ Created checklist with ${checklist.items.length} items`);
        console.log(`✓ Overall progress: ${checklist.overallProgress}%`);

        // Test 2: Update an item
        console.log('\nTest 2: Updating checklist item...');
        const firstItem = checklist.items[0];
        firstItem.completed = true;
        firstItem.completedAt = new Date();
        firstItem.notes = 'Test note';
        await checklist.save();
        console.log(`✓ Updated item: ${firstItem.title}`);
        console.log(`✓ New overall progress: ${checklist.overallProgress}%`);

        // Test 3: Verify default items structure
        console.log('\nTest 3: Verifying default items structure...');
        console.log(`✓ Total default items: ${defaultChecklistItems.length}`);

        const categories = [...new Set(defaultChecklistItems.map(i => i.category))];
        console.log(`✓ Categories: ${categories.length}`);
        categories.forEach(cat => {
            const count = defaultChecklistItems.filter(i => i.category === cat).length;
            console.log(`  - ${cat}: ${count} items`);
        });

        const priorities = {
            required: defaultChecklistItems.filter(i => i.priority === 'required').length,
            recommended: defaultChecklistItems.filter(i => i.priority === 'recommended').length,
            optional: defaultChecklistItems.filter(i => i.priority === 'optional').length
        };
        console.log(`✓ Priorities:`);
        console.log(`  - Required: ${priorities.required}`);
        console.log(`  - Recommended: ${priorities.recommended}`);
        console.log(`  - Optional: ${priorities.optional}`);

        // Test 4: Product-specific items
        console.log('\nTest 4: Verifying product-specific items...');
        const products = [...new Set(defaultChecklistItems.flatMap(i => i.productSpecific || []))];
        console.log(`✓ Products covered: ${products.join(', ')}`);

        // Test 5: Delete checklist
        console.log('\nTest 5: Deleting test checklist...');
        await PlaidChecklist.deleteOne({ userId: testUserId });
        console.log('✓ Deleted test checklist');

        console.log('\n✅ All tests passed!');
    } catch (error) {
        console.error('\n❌ Test failed:', error.message);
        console.error(error);
    } finally {
        await mongoose.connection.close();
        console.log('\n✓ Disconnected from MongoDB');
    }
}

// Run tests
testChecklistModel().catch(console.error);
