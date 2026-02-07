/**
 * Companies API Routes
 * CRUD and query endpoints for Owlban Group companies
 */

const express = require('express');
const router = express.Router();
const { Company } = require('../models/company');
const { companies: companiesData } = require('../config/companies');

/**
 * GET /api/companies
 * List all companies with optional filtering
 * Query params: sector, type, status, search
 */
router.get('/', async (req, res) => {
  try {
    const { sector, type, status, search } = req.query;

    // Try MongoDB first, fall back to static config
    let results;
    try {
      const filter = {};
      if (sector) filter.sector = sector;
      if (type) filter.type = type;
      if (status) filter.status = status;
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } }
        ];
      }

      results = await Company.find(filter).sort({ type: 1, name: 1 });
    } catch (dbError) {
      // MongoDB not available, use static data
      results = null;
    }

    // Fall back to static config if DB returned nothing
    if (!results || results.length === 0) {
      results = companiesData.filter(company => {
        let match = true;
        if (sector) match = match && company.sector === sector;
        if (type) match = match && company.type === type;
        if (status) match = match && company.status === status;
        if (search) {
          const searchLower = search.toLowerCase();
          match = match && (
            company.name.toLowerCase().includes(searchLower) ||
            company.description.toLowerCase().includes(searchLower)
          );
        }
        return match;
      });
    }

    // Compute summary stats
    const allCompanies = results.length > 0 ? results : companiesData;
    const sectors = [...new Set(allCompanies.map(c => c.sector))];
    const statusCounts = allCompanies.reduce((acc, c) => {
      acc[c.status] = (acc[c.status] || 0) + 1;
      return acc;
    }, {});

    res.json({
      companies: results,
      summary: {
        total: results.length,
        sectors: sectors,
        byStatus: statusCounts,
        byType: allCompanies.reduce((acc, c) => {
          acc[c.type] = (acc[c.type] || 0) + 1;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    console.error('Error fetching companies:', error.message);
    res.status(500).json({ error: 'Failed to fetch companies', details: error.message });
  }
});

/**
 * GET /api/companies/stats
 * Aggregate statistics for all companies
 */
router.get('/stats', async (req, res) => {
  try {
    let allCompanies;
    try {
      allCompanies = await Company.find({});
    } catch (dbError) {
      allCompanies = null;
    }

    if (!allCompanies || allCompanies.length === 0) {
      allCompanies = companiesData;
    }

    const sectorBreakdown = allCompanies.reduce((acc, c) => {
      if (!acc[c.sector]) acc[c.sector] = { count: 0, companies: [] };
      acc[c.sector].count++;
      acc[c.sector].companies.push(c.name);
      return acc;
    }, {});

    const typeBreakdown = allCompanies.reduce((acc, c) => {
      if (!acc[c.type]) acc[c.type] = { count: 0, companies: [] };
      acc[c.type].count++;
      acc[c.type].companies.push(c.name);
      return acc;
    }, {});

    const technologies = allCompanies.reduce((acc, c) => {
      (c.technologies || []).forEach(tech => {
        acc[tech] = (acc[tech] || 0) + 1;
      });
      return acc;
    }, {});

    res.json({
      totalCompanies: allCompanies.length,
      activeCompanies: allCompanies.filter(c => c.status === 'active').length,
      inDevelopment: allCompanies.filter(c => c.status === 'development').length,
      sectorBreakdown,
      typeBreakdown,
      topTechnologies: Object.entries(technologies)
        .sort((a, b) => b[1] - a[1])
        .map(([tech, count]) => ({ technology: tech, usedBy: count })),
      parentCompany: 'Owlban Group'
    });
  } catch (error) {
    console.error('Error fetching company stats:', error.message);
    res.status(500).json({ error: 'Failed to fetch company statistics', details: error.message });
  }
});

/**
 * GET /api/companies/sector/:sector
 * Get companies filtered by sector
 */
router.get('/sector/:sector', async (req, res) => {
  try {
    const { sector } = req.params;

    let results;
    try {
      results = await Company.find({ sector: { $regex: sector, $options: 'i' } }).sort({ name: 1 });
    } catch (dbError) {
      results = null;
    }

    if (!results || results.length === 0) {
      results = companiesData.filter(c =>
        c.sector.toLowerCase().includes(sector.toLowerCase())
      );
    }

    res.json({
      sector,
      companies: results,
      count: results.length
    });
  } catch (error) {
    console.error('Error fetching companies by sector:', error.message);
    res.status(500).json({ error: 'Failed to fetch companies by sector', details: error.message });
  }
});

/**
 * GET /api/companies/:slug
 * Get a single company by slug
 */
router.get('/:slug', async (req, res) => {
  try {
    const { slug } = req.params;

    let company;
    try {
      company = await Company.findOne({ slug });
    } catch (dbError) {
      company = null;
    }

    if (!company) {
      company = companiesData.find(c => c.slug === slug);
    }

    if (!company) {
      return res.status(404).json({ error: 'Company not found', slug });
    }

    res.json({ company });
  } catch (error) {
    console.error('Error fetching company:', error.message);
    res.status(500).json({ error: 'Failed to fetch company', details: error.message });
  }
});

/**
 * POST /api/companies/seed
 * Seed the database with all Owlban Group companies from config
 */
router.post('/seed', async (req, res) => {
  try {
    const results = [];
    for (const companyData of companiesData) {
      try {
        const existing = await Company.findOne({ slug: companyData.slug });
        if (existing) {
          const updated = await Company.findOneAndUpdate(
            { slug: companyData.slug },
            companyData,
            { new: true }
          );
          results.push({ action: 'updated', company: updated.name });
        } else {
          const created = await Company.create(companyData);
          results.push({ action: 'created', company: created.name });
        }
      } catch (err) {
        results.push({ action: 'error', company: companyData.name, error: err.message });
      }
    }

    res.json({
      message: 'Company seed completed',
      results,
      totalProcessed: results.length,
      created: results.filter(r => r.action === 'created').length,
      updated: results.filter(r => r.action === 'updated').length,
      errors: results.filter(r => r.action === 'error').length
    });
  } catch (error) {
    console.error('Error seeding companies:', error.message);
    res.status(500).json({ error: 'Failed to seed companies', details: error.message });
  }
});

module.exports = router;
