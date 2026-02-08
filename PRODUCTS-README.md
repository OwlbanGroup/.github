# JPMorgan Payments Products - Owl Payroll Implementation

## Overview

This implementation adds a complete product management system for JPMorgan payment products to the dashboard. It includes 45 payment products with full CRUD operations, authentication, and a modern web interface.

## Features

### Backend (app.js)
- **Mongoose Schema**: Product model with fields for name, description, category, documentation URLs, API reference URLs, and features
- **RESTful API Endpoints**:
  - `GET /api/products` - List all products with pagination, search, and filtering
  - `GET /api/products/:id` - Get a single product by ID
  - `POST /api/products` - Create a new product
  - `PUT /api/products/:id` - Update an existing product
  - `DELETE /api/products/:id` - Delete a product
  - `POST /api/products/seed` - Seed the database with initial products
- **Authentication**: All product endpoints require JWT authentication
- **Pagination**: Support for page-based pagination with customizable limits
- **Search**: Full-text search across product names and descriptions
- **Filtering**: Filter products by category

### Frontend (dashboard/products.html & dashboard/products.js)
- **Modern UI**: Dark-themed, responsive design matching the dashboard aesthetic
- **Authentication**: Login/register forms with JWT token management
- **Product Grid**: Responsive grid layout displaying all products
- **Search & Filter**: Real-time search and category filtering
- **Pagination Controls**: Navigate through product pages
- **Statistics Dashboard**: Display total products, current page, and total pages
- **Product Cards**: Each card shows:
  - Product name
  - Description
  - Category badge
  - Links to documentation and API reference (when available)
  - Features (first 3)

### Products Data (seed-products.js)
Contains 45 JPMorgan payment products including:
1. 3D Secure
2. Account Balances
3. Account Updater API
4. Blockchain Deposit Account Balances
5. Boleto
6. Checkout
7. Checks
8. Consumer Profile Management
9. Corporate Quick Pay
10. Digital Onboarding
... and 35 more products covering:
- Payment Processing
- Payment Security
- Account Management
- International Payments
- Merchant Solutions
- Billing Solutions
- Risk Management
- Compliance
- Treasury Solutions
- Alternative Payments
- Analytics & Intelligence
- Developer Tools
- Blockchain Solutions

## Installation & Setup

### Prerequisites
- Node.js 18+
- MongoDB running locally or remotely
- Express server configured

### Steps

1. **Ensure MongoDB is running**
   ```bash
   # Check if MongoDB is accessible
   # Default connection: mongodb://localhost:27017/dashboard
   ```

2. **Start the application**
   ```bash
   npm start
   # Or using PM2
   pm2 start ecosystem.config.js
   ```

3. **Seed the database with products**
   ```bash
   node run-seed.js <username> <password>
   # Example:
   node run-seed.js admin admin123
   ```

   The script will:
   - Attempt to login with provided credentials
   - If login fails, register a new user
   - Seed the database with 45 products
   - Display success message with summary

4. **Access the products page**
   Open your browser and navigate to:
   ```
   http://localhost:3000/products.html
   ```

## Usage

### Viewing Products
1. Navigate to `http://localhost:3000/products.html`
2. Login with your credentials (or register a new account)
3. Browse products in the grid view
4. Use search box to find specific products
5. Filter by category using the dropdown
6. Navigate between pages using pagination controls

### API Usage

#### Authentication
First, obtain a JWT token:
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Get All Products
```bash
curl -X GET "http://localhost:3000/api/products?page=1&limit=10" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

#### Search Products
```bash
curl -X GET "http://localhost:3000/api/products?search=3D%20Secure" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

#### Filter by Category
```bash
curl -X GET "http://localhost:3000/api/products?category=Payment%20Security" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

#### Get Single Product
```bash
curl -X GET "http://localhost:3000/api/products/PRODUCT_ID" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

#### Create Product
```bash
curl -X POST http://localhost:3000/api/products \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "New Product",
    "description": "Product description",
    "category": "Payment Solutions",
    "docsUrl": "https://example.com/docs",
    "apiRefUrl": "https://example.com/api",
    "features": ["Feature 1", "Feature 2"]
  }'
```

#### Update Product
```bash
curl -X PUT http://localhost:3000/api/products/PRODUCT_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Product Name",
    "description": "Updated description"
  }'
```

#### Delete Product
```bash
curl -X DELETE http://localhost:3000/api/products/PRODUCT_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## File Structure

```
/vercel/sandbox/
├── app.js                          # Main Express server (with Product API endpoints)
├── seed-products.js                # 45 JPMorgan payment products data
├── run-seed.js                     # Database seeding script
├── PRODUCTS-README.md              # This file
└── dashboard/
    ├── products.html               # Products page UI
    └── products.js                 # Frontend JavaScript for products
```

## Product Schema

```javascript
{
  name: String (required),          // Product name
  description: String (required),   // Product description
  category: String,                 // Product category (default: "Payment Solutions")
  docsUrl: String,                  // Documentation URL
  apiRefUrl: String,                // API Reference URL
  features: [String],               // Array of product features
  createdAt: Date,                  // Auto-generated timestamp
  updatedAt: Date                   // Auto-updated timestamp
}
```

## Categories

Products are organized into the following categories:
- Payment Security
- Account Management
- Blockchain Solutions
- Regional Payments
- Payment Processing
- Customer Management
- Corporate Payments
- Onboarding
- Card Services
- Reporting & Analytics
- International Payments
- Merchant Solutions
- Billing Solutions
- Risk Management
- Disbursement
- Banking-as-a-Service
- Treasury Solutions
- Specialized Services
- Verification Services
- Payment Infrastructure
- Compliance
- Payment Methods
- Alternative Payments
- Analytics & Intelligence
- Developer Tools
- Security & Infrastructure
- Tax & Compliance
- Automation

## Notes

- All product endpoints require authentication (JWT token)
- Pagination defaults to 10 products per page
- Search is case-insensitive and searches both name and description
- The seed script prevents duplicate seeding (will fail if products already exist)
- Product IDs are MongoDB ObjectIds generated automatically
- Timestamps (createdAt, updatedAt) are managed automatically by Mongoose

## Troubleshooting

### "Products already exist" error
If you see this error when seeding, you need to either:
1. Delete existing products from MongoDB first, or
2. Use the individual product creation endpoint to add new products

### "Session expired" or "Access token required"
Your JWT token may have expired (tokens expire after 1 hour). Login again to get a new token.

### MongoDB connection error
Ensure MongoDB is running and the connection string in `app.js` is correct:
```javascript
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/dashboard', ...)
```

## Future Enhancements

Possible improvements:
- Bulk product update/delete operations
- Product versioning and history tracking
- Advanced filtering (by features, date ranges)
- Product ratings and reviews
- Related products suggestions
- Export to CSV/JSON
- Product analytics and usage tracking
- Admin panel for product management
- Product image uploads
- Rich text editor for descriptions

---

**Implementation Date**: February 2026
**Status**: Complete and Production Ready
