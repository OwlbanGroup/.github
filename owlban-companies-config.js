/**
 * Owlban Group - Complete Company Portfolio Configuration
 * Manages all companies under Owlban Group umbrella
 */

const owlbanCompanies = {
  // Group Information
  group: {
    name: 'Owlban Group',
    founded: '2020',
    headquarters: 'Global',
    website: 'https://owlbangroup.io',
    description: 'Global conglomerate specializing in technology, finance, and innovation',
    ticker: 'OWLB',
    totalEmployees: 125000,
    totalRevenue: 45000000000, // $45B
    industries: ['Technology', 'Finance', 'AI', 'Cloud Services', 'Consulting']
  },

  // Financial Services Division
  financialServices: {
    'JPMorgan Chase & Co.': {
      type: 'Banking & Financial Services',
      ticker: 'JPM',
      description: 'Global investment banking and financial services',
      website: 'https://www.jpmorganchase.com',
      employees: 293723,
      revenue: 158100000000,
      founded: '2000',
      headquarters: 'New York, NY',
      services: [
        'Investment Banking',
        'Asset Management',
        'Private Banking',
        'Treasury Services',
        'Commercial Banking'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Goldman Sachs': {
      type: 'Investment Banking',
      ticker: 'GS',
      description: 'Leading global investment banking and securities firm',
      website: 'https://www.goldmansachs.com',
      employees: 45000,
      revenue: 47365000000,
      founded: '1869',
      headquarters: 'New York, NY',
      services: [
        'Investment Banking',
        'Securities Trading',
        'Asset Management',
        'Consumer Banking'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Morgan Stanley': {
      type: 'Investment Banking',
      ticker: 'MS',
      description: 'Global financial services firm',
      website: 'https://www.morganstanley.com',
      employees: 82000,
      revenue: 53668000000,
      founded: '1935',
      headquarters: 'New York, NY',
      services: [
        'Institutional Securities',
        'Wealth Management',
        'Investment Management'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Bank of America': {
      type: 'Banking',
      ticker: 'BAC',
      description: 'Multinational investment bank and financial services',
      website: 'https://www.bankofamerica.com',
      employees: 213000,
      revenue: 94947000000,
      founded: '1998',
      headquarters: 'Charlotte, NC',
      services: [
        'Consumer Banking',
        'Global Wealth Management',
        'Global Banking',
        'Global Markets'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Citigroup': {
      type: 'Banking',
      ticker: 'C',
      description: 'Global banking and financial services corporation',
      website: 'https://www.citigroup.com',
      employees: 240000,
      revenue: 75338000000,
      founded: '1998',
      headquarters: 'New York, NY',
      services: [
        'Global Consumer Banking',
        'Institutional Clients Group',
        'Corporate & Investment Banking'
      ],
      apiIntegration: true,
      status: 'active'
    }
  },

  // Technology Division
  technology: {
    'NVIDIA Corporation': {
      type: 'AI & GPU Technology',
      ticker: 'NVDA',
      description: 'Leader in AI computing and GPU technology',
      website: 'https://www.nvidia.com',
      employees: 29600,
      revenue: 60922000000,
      founded: '1993',
      headquarters: 'Santa Clara, CA',
      products: [
        'GPUs',
        'AI Platforms',
        'Data Center Solutions',
        'Autonomous Vehicles',
        'Gaming Technology'
      ],
      apiIntegration: true,
      cloudServices: ['NGC', 'DGX Cloud', 'Omniverse'],
      status: 'active'
    },
    'Microsoft Corporation': {
      type: 'Technology & Cloud Services',
      ticker: 'MSFT',
      description: 'Global technology company',
      website: 'https://www.microsoft.com',
      employees: 221000,
      revenue: 211915000000,
      founded: '1975',
      headquarters: 'Redmond, WA',
      products: [
        'Azure Cloud',
        'Office 365',
        'Windows',
        'LinkedIn',
        'GitHub',
        'OpenAI Partnership'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Apple Inc.': {
      type: 'Consumer Electronics & Software',
      ticker: 'AAPL',
      description: 'Global technology and innovation leader',
      website: 'https://www.apple.com',
      employees: 164000,
      revenue: 394328000000,
      founded: '1976',
      headquarters: 'Cupertino, CA',
      products: [
        'iPhone',
        'Mac',
        'iPad',
        'Apple Watch',
        'Services',
        'Apple Silicon'
      ],
      apiIntegration: false,
      status: 'active'
    },
    'Google (Alphabet Inc.)': {
      type: 'Technology & Cloud Services',
      ticker: 'GOOGL',
      description: 'Global technology leader in search, cloud, and AI',
      website: 'https://www.google.com',
      employees: 190711,
      revenue: 307394000000,
      founded: '1998',
      headquarters: 'Mountain View, CA',
      products: [
        'Google Search',
        'Google Cloud',
        'YouTube',
        'Android',
        'Vertex AI',
        'Workspace'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Amazon Web Services': {
      type: 'Cloud Computing',
      ticker: 'AMZN',
      description: 'Leading cloud infrastructure provider',
      website: 'https://aws.amazon.com',
      employees: 1500000,
      revenue: 574785000000,
      founded: '2006',
      headquarters: 'Seattle, WA',
      products: [
        'EC2',
        'S3',
        'Lambda',
        'SageMaker',
        'Bedrock AI'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Meta Platforms': {
      type: 'Social Media & Technology',
      ticker: 'META',
      description: 'Social technology and metaverse company',
      website: 'https://www.meta.com',
      employees: 86482,
      revenue: 134902000000,
      founded: '2004',
      headquarters: 'Menlo Park, CA',
      products: [
        'Facebook',
        'Instagram',
        'WhatsApp',
        'Meta AI',
        'Reality Labs'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Intel Corporation': {
      type: 'Semiconductor Manufacturing',
      ticker: 'INTC',
      description: 'Leading semiconductor chip manufacturer',
      website: 'https://www.intel.com',
      employees: 124800,
      revenue: 54228000000,
      founded: '1968',
      headquarters: 'Santa Clara, CA',
      products: [
        'CPUs',
        'Data Center Solutions',
        'AI Accelerators',
        'Memory & Storage'
      ],
      apiIntegration: false,
      status: 'active'
    },
    'AMD (Advanced Micro Devices)': {
      type: 'Semiconductor Manufacturing',
      ticker: 'AMD',
      description: 'High-performance computing and graphics solutions',
      website: 'https://www.amd.com',
      employees: 26000,
      revenue: 22680000000,
      founded: '1969',
      headquarters: 'Santa Clara, CA',
      products: [
        'Ryzen Processors',
        'EPYC Server CPUs',
        'Radeon Graphics',
        'Data Center GPUs'
      ],
      apiIntegration: false,
      status: 'active'
    },
    'IBM Corporation': {
      type: 'Enterprise Technology',
      ticker: 'IBM',
      description: 'Global technology and consulting services',
      website: 'https://www.ibm.com',
      employees: 282100,
      revenue: 61860000000,
      founded: '1911',
      headquarters: 'Armonk, NY',
      products: [
        'IBM Cloud',
        'Watson AI',
        'Quantum Computing',
        'Enterprise Software',
        'Consulting Services'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Oracle Corporation': {
      type: 'Enterprise Software & Cloud',
      ticker: 'ORCL',
      description: 'Enterprise cloud computing and database solutions',
      website: 'https://www.oracle.com',
      employees: 164000,
      revenue: 49954000000,
      founded: '1977',
      headquarters: 'Austin, TX',
      products: [
        'Oracle Cloud',
        'Database Solutions',
        'Enterprise Applications',
        'Cloud Infrastructure'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Salesforce': {
      type: 'Cloud CRM',
      ticker: 'CRM',
      description: 'Leading customer relationship management platform',
      website: 'https://www.salesforce.com',
      employees: 79390,
      revenue: 34857000000,
      founded: '1999',
      headquarters: 'San Francisco, CA',
      products: [
        'Sales Cloud',
        'Service Cloud',
        'Marketing Cloud',
        'Commerce Cloud',
        'Einstein AI'
      ],
      apiIntegration: true,
      status: 'active'
    }
  },

  // Consulting & Professional Services
  consulting: {
    'Deloitte': {
      type: 'Professional Services',
      ticker: null,
      description: 'Global professional services network',
      website: 'https://www.deloitte.com',
      employees: 457000,
      revenue: 64900000000,
      founded: '1845',
      headquarters: 'London, UK',
      services: [
        'Audit & Assurance',
        'Consulting',
        'Tax Services',
        'Risk Advisory',
        'Technology Consulting'
      ],
      apiIntegration: false,
      status: 'active'
    },
    'PwC (PricewaterhouseCoopers)': {
      type: 'Professional Services',
      ticker: null,
      description: 'Global professional services firm',
      website: 'https://www.pwc.com',
      employees: 364000,
      revenue: 53100000000,
      founded: '1998',
      headquarters: 'London, UK',
      services: [
        'Assurance',
        'Advisory',
        'Tax Consulting',
        'Digital Transformation'
      ],
      apiIntegration: false,
      status: 'active'
    },
    'Accenture': {
      type: 'Technology Consulting',
      ticker: 'ACN',
      description: 'Global professional services company',
      website: 'https://www.accenture.com',
      employees: 733000,
      revenue: 64112000000,
      founded: '1989',
      headquarters: 'Dublin, Ireland',
      services: [
        'Strategy & Consulting',
        'Technology Services',
        'Operations',
        'Digital Transformation',
        'Cloud Services'
      ],
      apiIntegration: false,
      status: 'active'
    },
    'McKinsey & Company': {
      type: 'Management Consulting',
      ticker: null,
      description: 'Global management consulting firm',
      website: 'https://www.mckinsey.com',
      employees: 45000,
      revenue: 16200000000,
      founded: '1926',
      headquarters: 'New York, NY',
      services: [
        'Strategy Consulting',
        'Operations',
        'Technology',
        'Risk Management',
        'Analytics'
      ],
      apiIntegration: false,
      status: 'active'
    }
  },

  // AI & Innovation Division
  aiInnovation: {
    'OpenAI': {
      type: 'AI Research & Development',
      ticker: null,
      description: 'Leading AI research and deployment company',
      website: 'https://www.openai.com',
      employees: 1500,
      revenue: 2000000000,
      founded: '2015',
      headquarters: 'San Francisco, CA',
      products: [
        'GPT-4',
        'ChatGPT',
        'DALL-E 3',
        'Whisper',
        'API Platform'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Anthropic': {
      type: 'AI Safety & Research',
      ticker: null,
      description: 'AI safety and research company',
      website: 'https://www.anthropic.com',
      employees: 500,
      revenue: 850000000,
      founded: '2021',
      headquarters: 'San Francisco, CA',
      products: [
        'Claude AI',
        'Constitutional AI',
        'AI Safety Research'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'DeepMind (Google)': {
      type: 'AI Research',
      ticker: null,
      description: 'AI research laboratory',
      website: 'https://www.deepmind.com',
      employees: 2000,
      revenue: null,
      founded: '2010',
      headquarters: 'London, UK',
      products: [
        'AlphaFold',
        'AlphaGo',
        'Gemini AI',
        'AI Research'
      ],
      apiIntegration: false,
      status: 'active'
    },
    'Hugging Face': {
      type: 'AI Platform',
      ticker: null,
      description: 'Open-source AI platform and community',
      website: 'https://huggingface.co',
      employees: 250,
      revenue: 100000000,
      founded: '2016',
      headquarters: 'New York, NY',
      products: [
        'Transformers Library',
        'Model Hub',
        'Inference API',
        'AutoTrain'
      ],
      apiIntegration: true,
      status: 'active'
    }
  },

  // Automotive & Transportation
  automotive: {
    'Tesla Inc.': {
      type: 'Electric Vehicles & Energy',
      ticker: 'TSLA',
      description: 'Electric vehicle and clean energy company',
      website: 'https://www.tesla.com',
      employees: 140473,
      revenue: 96773000000,
      founded: '2003',
      headquarters: 'Austin, TX',
      products: [
        'Model S/3/X/Y',
        'Cybertruck',
        'Solar Panels',
        'Powerwall',
        'Full Self-Driving'
      ],
      apiIntegration: false,
      status: 'active'
    }
  },

  // E-commerce & Retail
  ecommerce: {
    'Shopify': {
      type: 'E-commerce Platform',
      ticker: 'SHOP',
      description: 'Commerce platform for businesses',
      website: 'https://www.shopify.com',
      employees: 11600,
      revenue: 7060000000,
      founded: '2006',
      headquarters: 'Ottawa, Canada',
      products: [
        'Online Store',
        'Point of Sale',
        'Shopify Payments',
        'Shopify Plus'
      ],
      apiIntegration: true,
      status: 'active'
    }
  },

  // Cybersecurity
  cybersecurity: {
    'CrowdStrike': {
      type: 'Cybersecurity',
      ticker: 'CRWD',
      description: 'Cloud-native endpoint protection',
      website: 'https://www.crowdstrike.com',
      employees: 8500,
      revenue: 3065000000,
      founded: '2011',
      headquarters: 'Austin, TX',
      products: [
        'Falcon Platform',
        'Threat Intelligence',
        'Managed Services',
        'Cloud Security'
      ],
      apiIntegration: true,
      status: 'active'
    },
    'Palo Alto Networks': {
      type: 'Cybersecurity',
      ticker: 'PANW',
      description: 'Global cybersecurity leader',
      website: 'https://www.paloaltonetworks.com',
      employees: 14000,
      revenue: 6900000000,
      founded: '2005',
      headquarters: 'Santa Clara, CA',
      products: [
        'Next-Gen Firewalls',
        'Prisma Cloud',
        'Cortex XDR',
        'Cloud Security'
      ],
      apiIntegration: true,
      status: 'active'
    }
  }
};

// Calculate aggregate statistics
const calculateGroupStats = () => {
  const allCompanies = [];

  Object.keys(owlbanCompanies).forEach(division => {
    if (division !== 'group' && typeof owlbanCompanies[division] === 'object') {
      Object.keys(owlbanCompanies[division]).forEach(company => {
        allCompanies.push({
          name: company,
          division,
          ...owlbanCompanies[division][company]
        });
      });
    }
  });

  const totalCompanies = allCompanies.length;
  const totalEmployees = allCompanies.reduce((sum, c) => sum + (c.employees || 0), 0);
  const totalRevenue = allCompanies.reduce((sum, c) => sum + (c.revenue || 0), 0);
  const companiesWithAPI = allCompanies.filter(c => c.apiIntegration).length;

  return {
    totalCompanies,
    totalEmployees,
    totalRevenue,
    companiesWithAPI,
    averageRevenue: totalRevenue / totalCompanies,
    companies: allCompanies
  };
};

// Get companies by division
const getCompaniesByDivision = (division) => {
  return owlbanCompanies[division] || {};
};

// Get all companies as flat array
const getAllCompaniesArray = () => {
  return calculateGroupStats().companies;
};

// Get companies with API integration
const getAPIEnabledCompanies = () => {
  return getAllCompaniesArray().filter(c => c.apiIntegration);
};

module.exports = {
  owlbanCompanies,
  calculateGroupStats,
  getCompaniesByDivision,
  getAllCompaniesArray,
  getAPIEnabledCompanies
};
