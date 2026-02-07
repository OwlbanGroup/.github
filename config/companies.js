/**
 * Owlban Group Companies Configuration
 * Complete registry of all Owlban Group companies and subsidiaries
 */

const companies = [
  {
    name: 'Owlban Group',
    slug: 'owlban-group',
    description: 'Parent holding company providing life coaching, personal development, and fintech solutions. Headquartered in Huntersville, NC. Specializes in one-on-one coaching, group coaching, workshops, and online courses with expertise in career coaching, stress management, relationship coaching, and personal development.',
    sector: 'Life Coaching',
    type: 'parent',
    status: 'active',
    website: 'https://owlbangroup.com',
    github: 'https://github.com/OwlbanGroup',
    technologies: ['Node.js', 'Express', 'MongoDB', 'NVIDIA AI', 'OpenAI'],
    metadata: {
      address: '7438 Stillbrook Bend Ct, Huntersville, NC, USA',
      phone: '704-241-0685',
      methodology: ['Positive Psychology', 'Mindfulness', 'Cognitive-Behavioral Therapy']
    }
  },
  {
    name: 'Owlban Group NVIDIA',
    slug: 'owlban-group-nvidia',
    description: 'Strategic AI partnership division between Owlban Group and NVIDIA. Focuses on GPU-accelerated AI computing, deep learning model deployment, and enterprise AI solutions leveraging NVIDIA NGC and Grace Blackwell architecture.',
    sector: 'AI/Technology',
    type: 'partnership',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/Owlban-Group-NVIDIA',
    technologies: ['Python', 'NVIDIA NGC', 'CUDA', 'TensorRT', 'Grace Blackwell', 'AI Workbench'],
    metadata: {
      partner: 'NVIDIA Corporation',
      focus: 'GPU-accelerated AI and deep learning'
    }
  },
  {
    name: 'GOD',
    slug: 'god',
    description: 'Spiritual technology platform providing direct digital connection and communication experiences. A unique intersection of faith-based services and modern technology.',
    sector: 'Spiritual/Technology',
    type: 'subsidiary',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/GOD',
    technologies: ['JavaScript', 'Node.js'],
    metadata: {
      focus: 'Spiritual technology and digital faith services'
    }
  },
  {
    name: 'GOD Token Coin',
    slug: 'god-token-coin',
    description: 'Cryptocurrency and blockchain token project. GOD Coin is a digital currency initiative combining blockchain technology with spiritual community values.',
    sector: 'Blockchain/Crypto',
    type: 'subsidiary',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/GOD-TOKEN-COIN',
    technologies: ['JavaScript', 'Blockchain', 'Smart Contracts', 'Web3'],
    metadata: {
      tokenName: 'GOD Coin',
      type: 'Cryptocurrency'
    }
  },
  {
    name: 'Tartarian AI',
    slug: 'tartarian-ai',
    description: 'Advanced artificial intelligence technology company specializing in Tartarian AI systems. Develops cutting-edge AI models and research platforms for next-generation computing.',
    sector: 'AI/Technology',
    type: 'subsidiary',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/Tartarian-AI',
    technologies: ['Python', 'Machine Learning', 'Deep Learning', 'Neural Networks'],
    metadata: {
      focus: 'Advanced AI research and development'
    }
  },
  {
    name: 'AI Post-Quantum AI StockMarket',
    slug: 'ai-post-quantum-stockmarket',
    description: 'Post-quantum AI-powered stock market analysis and trading platform. Leverages quantum-resistant algorithms and artificial intelligence for financial market predictions and automated trading strategies.',
    sector: 'Fintech',
    type: 'subsidiary',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/AI-POST-QUANTUM-AI-STOCKMARKET',
    technologies: ['Python', 'AI/ML', 'Quantum Computing', 'Financial APIs', 'Trading Algorithms'],
    metadata: {
      focus: 'AI-driven stock market analysis with post-quantum security'
    }
  },
  {
    name: 'SpotLawful AI',
    slug: 'spotlawful-ai',
    description: 'AI-powered legal technology platform. SpotLawful AI provides intelligent legal analysis, document review, compliance monitoring, and legal research automation.',
    sector: 'AI/Legal',
    type: 'subsidiary',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/SpotLawful-AI',
    technologies: ['Python', 'NLP', 'Machine Learning', 'Legal AI'],
    metadata: {
      focus: 'AI-powered legal technology and compliance'
    }
  },
  {
    name: 'Capetain Cetriva',
    slug: 'capetain-cetriva',
    description: 'Technology venture focused on innovative digital solutions. Capetain Cetriva develops next-generation applications and platforms for enterprise and consumer markets.',
    sector: 'AI/Technology',
    type: 'venture',
    status: 'development',
    website: null,
    github: 'https://github.com/OwlbanGroup/Capetain-Cetriva',
    technologies: ['Python', 'Cloud Computing', 'APIs'],
    metadata: {
      focus: 'Innovative digital solutions'
    }
  },
  {
    name: 'OwlbanGroup CoetusApp',
    slug: 'owlbangroup-coetusapp',
    description: 'Community-focused social application platform. CoetusApp connects people through shared interests, group activities, and collaborative experiences within the Owlban Group ecosystem.',
    sector: 'Social/Community',
    type: 'subsidiary',
    status: 'development',
    website: null,
    github: 'https://github.com/OwlbanGroup/OwlbanGroup-CoetusApp',
    technologies: ['Python', 'Social APIs', 'Real-time Communication'],
    metadata: {
      focus: 'Community building and social networking'
    }
  },
  {
    name: 'Nova Blocks',
    slug: 'nova-blocks',
    description: 'Community blockchain application platform. Nova Blocks provides decentralized community tools, blockchain-based governance, and distributed application infrastructure.',
    sector: 'Blockchain/Crypto',
    type: 'subsidiary',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/Nova-Blocks',
    technologies: ['Python', 'Blockchain', 'Distributed Systems', 'Smart Contracts'],
    metadata: {
      focus: 'Community blockchain infrastructure'
    }
  },
  {
    name: 'Equity Shield Advocates',
    slug: 'equity-shield-advocates',
    description: 'Legal and financial advocacy platform focused on equity protection, civil rights, and financial justice. Provides tools and resources for legal advocacy and equity shield services.',
    sector: 'Legal/Finance',
    type: 'subsidiary',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/Equity-Shield-Advocates',
    technologies: ['PowerShell', 'Automation', 'Legal Tech'],
    metadata: {
      focus: 'Equity protection and legal advocacy'
    }
  },
  {
    name: 'AI PostOffice',
    slug: 'ai-postoffice',
    description: 'AI-powered logistics and communication platform. AI PostOffice reimagines postal and delivery services through artificial intelligence, automated routing, and smart logistics management.',
    sector: 'AI/Logistics',
    type: 'subsidiary',
    status: 'active',
    website: null,
    github: 'https://github.com/OwlbanGroup/urban-octo-lamp',
    technologies: ['JavaScript', 'AI/ML', 'Logistics APIs', 'Route Optimization'],
    metadata: {
      repoName: 'urban-octo-lamp',
      focus: 'AI-powered postal and logistics services'
    }
  },
  {
    name: 'Fuzzy Fortnight',
    slug: 'fuzzy-fortnight',
    description: 'Financial services fintech application combining the best products from multiple financial services providers into a unified platform for consumers and businesses.',
    sector: 'Fintech',
    type: 'project',
    status: 'development',
    website: null,
    github: 'https://github.com/OwlbanGroup/fuzzy-fortnight',
    technologies: ['Fintech', 'Financial APIs', 'Payment Processing'],
    metadata: {
      focus: 'Unified fintech solutions platform'
    }
  },
  {
    name: 'Super Meme',
    slug: 'super-meme',
    description: 'Financial services fintech application combining the best products from multiple financial services providers. Focuses on innovative financial product aggregation and distribution.',
    sector: 'Fintech',
    type: 'project',
    status: 'development',
    website: null,
    github: 'https://github.com/OwlbanGroup/super-meme',
    technologies: ['Fintech', 'Financial APIs', 'Product Aggregation'],
    metadata: {
      focus: 'Financial product aggregation platform'
    }
  }
];

module.exports = { companies };
