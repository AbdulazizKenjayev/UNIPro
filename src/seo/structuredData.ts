import type { SequencePhase } from '../three/uniproBlueprint';

export type ActiveSectionId = SequencePhase | 'faq';

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  tag: string;
}

export const FAQ_ITEMS: ReadonlyArray<FaqItem> = [
  {
    id: 'services-scope',
    tag: 'CRM · ERP · SaaS · AI',
    question: 'What core IT systems and software products does UniPro develop?',
    answer:
      'Over 8+ years, our 40+ specialist team has engineered custom CRM and ERP systems, multi-tenant SaaS platforms, autonomous AI Agents, E-Commerce storefronts, high-converting Landing pages, and multi-vendor Marketplaces alongside full-cycle custom IT services.',
  },
  {
    id: 'methodology',
    tag: 'Agile Delivery',
    question: 'What project methodology and delivery timeline do you follow?',
    answer:
      'We execute in structured 2-week Agile sprints starting from technical architecture discovery and UI/UX prototyping, followed by CI/CD staging releases, automated QA, and weekly milestone demos—proven across 120+ local and 60+ global deployments.',
  },
  {
    id: 'ai-agents',
    tag: 'AI Integration',
    question: 'Can UniPro integrate AI Agents into our existing CRM or ERP workflows?',
    answer:
      'Yes. We build workflow-aware AI Agents connected directly to your CRM, ERP, databases, and messaging channels with role-based permissions, audit logging, and human-in-the-loop approvals to automate lead qualification, support, and operations.',
  },
  {
    id: 'growth-marketing',
    tag: 'SEO · Meta · Google Ads',
    question: 'Do you handle SEO optimization, Meta Ads, and Google Ads alongside development?',
    answer:
      'Yes. Every web platform, E-Commerce store, Landing page, and Marketplace can be paired with technical SEO optimization, Schema.org indexing, conversion tracking, and managed Meta Ads and Google Ads campaigns run by our in-house performance team.',
  },
  {
    id: 'partners-team',
    tag: '40+ Specialists',
    question: 'How does UniPro collaborate with local and international partner companies?',
    answer:
      'Backed by 20+ local partner companies and 4 international partners, we support both dedicated cross-functional product pods and fixed-scope turnkey engagements with post-launch SLA support and knowledge transfer.',
  },
];

interface JsonLdOffer {
  '@type': 'Offer';
  availability: string;
  priceCurrency: string;
  url: string;
}

interface JsonLdServiceItem {
  '@type': 'Service';
  '@id': string;
  name: string;
  serviceType: string;
  category: string;
  serviceOutput: string;
  description: string;
  areaServed: string[];
  audience: {
    '@type': 'BusinessAudience';
    audienceType: string;
  };
  provider: {
    '@id': string;
  };
  offers: JsonLdOffer;
}

export interface ActiveSectionSeoMeta {
  title: string;
  description: string;
  canonicalUrl: string;
}

const KNOWN_CAPABILITIES = [
  'CRM Development',
  'ERP Systems',
  'SaaS Platforms',
  'Autonomous AI Agents',
  'E-Commerce Engineering',
  'Multi-Vendor Marketplaces',
  'Landing Pages',
  'Technical SEO Optimization',
  'Meta Ads Management',
  'Google Ads Management',
  'Full-Cycle Custom IT Services',
];

function buildOrganizationNode(pageUrl: string): Record<string, unknown> {
  return {
    '@type': ['Organization', 'ProfessionalService'],
    '@id': `${pageUrl}#organization`,
    name: 'UniPro',
    url: pageUrl,
    slogan: 'Full-Cycle IT Engineering, AI Systems & Digital Growth',
    description:
      'Full-cycle IT company with 8+ years of experience, 40+ specialists, 120+ local and 60+ global projects, 20+ local partner companies, and 4 international partners.',
    numberOfEmployees: {
      '@type': 'QuantitativeValue',
      minValue: 40,
    },
    knowsAbout: KNOWN_CAPABILITIES,
  };
}

function buildBreadcrumbList(pageUrl: string, sectionName: string, anchor: string): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'UniPro IT Company',
        item: pageUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: sectionName,
        item: `${pageUrl}#${anchor}`,
      },
    ],
  };
}

function createEnterpriseServices(pageUrl: string): JsonLdServiceItem[] {
  const provider = { '@id': `${pageUrl}#organization` };
  return [
    {
      '@type': 'Service',
      '@id': `${pageUrl}#service-crm`,
      name: 'Custom CRM Development',
      serviceType: 'CRM Software Engineering',
      category: 'CRM',
      serviceOutput: 'Tailored Omnichannel CRM Pipeline, Lead Scoring & Automated Follow-Up Platform',
      description:
        'Custom CRM platforms engineered with role-based sales pipelines, omnichannel messaging integration, retention analytics, and automated lead routing backed by 8+ years of delivery.',
      areaServed: ['Local', 'Global'],
      audience: { '@type': 'BusinessAudience', audienceType: 'B2B & B2C Enterprises' },
      provider,
      offers: {
        '@type': 'Offer',
        availability: 'https://schema.org/InStock',
        priceCurrency: 'USD',
        url: `${pageUrl}#education`,
      },
    },
    {
      '@type': 'Service',
      '@id': `${pageUrl}#service-erp`,
      name: 'Enterprise ERP Systems',
      serviceType: 'ERP Architecture & Resource Planning',
      category: 'ERP',
      serviceOutput: 'Unified Multi-Branch Inventory, Finance, HR & Operations Control Platform',
      description:
        'Custom ERP systems unifying warehouse inventory, procurement, accounting, HR workflows, and real-time executive BI dashboards across distributed branches.',
      areaServed: ['Local', 'Global'],
      audience: { '@type': 'BusinessAudience', audienceType: 'Mid-Market & Enterprise Operations' },
      provider,
      offers: {
        '@type': 'Offer',
        availability: 'https://schema.org/InStock',
        priceCurrency: 'USD',
        url: `${pageUrl}#education`,
      },
    },
    {
      '@type': 'Service',
      '@id': `${pageUrl}#service-saas`,
      name: 'Multi-Tenant SaaS Platforms',
      serviceType: 'SaaS Product Engineering',
      category: 'SaaS',
      serviceOutput: 'Cloud-Native Multi-Tenant Web Application with Subscription Billing & APIs',
      description:
        'Scalable SaaS platforms featuring isolated tenant workspaces, recurring billing automation, SSO authentication, telemetry, and high-availability cloud APIs.',
      areaServed: ['Local', 'Global'],
      audience: { '@type': 'BusinessAudience', audienceType: 'SaaS Founders & Product Companies' },
      provider,
      offers: {
        '@type': 'Offer',
        availability: 'https://schema.org/InStock',
        priceCurrency: 'USD',
        url: `${pageUrl}#education`,
      },
    },
    {
      '@type': 'Service',
      '@id': `${pageUrl}#service-ai-agents`,
      name: 'Autonomous AI Agents',
      serviceType: 'AI Agent & Enterprise Workflow Automation',
      category: 'AI Agents',
      serviceOutput: 'Workflow-Connected AI Agents with CRM/ERP Tool Calling & Guardrails',
      description:
        'Production AI Agents integrated into CRM, ERP, databases, and customer support channels with structured RAG, audit logging, and human-in-the-loop approvals.',
      areaServed: ['Local', 'Global'],
      audience: { '@type': 'BusinessAudience', audienceType: 'Automation-Driven Organizations' },
      provider,
      offers: {
        '@type': 'Offer',
        availability: 'https://schema.org/InStock',
        priceCurrency: 'USD',
        url: `${pageUrl}#education`,
      },
    },
  ];
}

function createCommerceAndGrowthServices(pageUrl: string): JsonLdServiceItem[] {
  const provider = { '@id': `${pageUrl}#organization` };
  return [
    {
      '@type': 'Service',
      '@id': `${pageUrl}#service-ecommerce`,
      name: 'E-Commerce & Marketplace Engineering',
      serviceType: 'E-Commerce, Marketplaces & Landing Pages',
      category: 'E-Commerce',
      serviceOutput: 'High-Speed Online Storefronts, Multi-Vendor Marketplaces & Landing Pages',
      description:
        'Conversion-engineered E-Commerce stores, multi-vendor Marketplaces, and Landing pages proven across 120+ local and 60+ global launches.',
      areaServed: ['Local', 'Global'],
      audience: { '@type': 'BusinessAudience', audienceType: 'Retail, D2C & Marketplace Operators' },
      provider,
      offers: {
        '@type': 'Offer',
        availability: 'https://schema.org/InStock',
        priceCurrency: 'USD',
        url: `${pageUrl}#technology`,
      },
    },
    {
      '@type': 'Service',
      '@id': `${pageUrl}#service-seo`,
      name: 'Technical SEO Optimization',
      serviceType: 'Search Engine Optimization & Structured Data',
      category: 'SEO',
      serviceOutput: 'Core Web Vitals Tuning, Semantic Schema.org Markup & Organic Ranking Growth',
      description:
        'Comprehensive technical SEO optimization covering crawl architecture, Core Web Vitals, canonical indexing, and rich Schema.org JSON-LD deployment.',
      areaServed: ['Local', 'Global'],
      audience: { '@type': 'BusinessAudience', audienceType: 'Digital Businesses & Brands' },
      provider,
      offers: {
        '@type': 'Offer',
        availability: 'https://schema.org/InStock',
        priceCurrency: 'USD',
        url: `${pageUrl}#technology`,
      },
    },
    {
      '@type': 'Service',
      '@id': `${pageUrl}#service-paid-ads`,
      name: 'Meta Ads & Google Ads Management',
      serviceType: 'Performance Digital Advertising',
      category: 'Paid Acquisition',
      serviceOutput: 'Full-Funnel Meta Ads & Google Ads Campaigns with Server-Side Attribution',
      description:
        'ROI-tracked Meta Ads and Google Ads campaigns wired directly into CRM conversion events and server-side analytics.',
      areaServed: ['Local', 'Global'],
      audience: { '@type': 'BusinessAudience', audienceType: 'Growth-Stage & Commerce Companies' },
      provider,
      offers: {
        '@type': 'Offer',
        availability: 'https://schema.org/InStock',
        priceCurrency: 'USD',
        url: `${pageUrl}#technology`,
      },
    },
  ];
}

export function getActiveSectionSeoMeta(
  section: ActiveSectionId,
  pageUrl: string,
): ActiveSectionSeoMeta {
  if (section === 'education') {
    return {
      title: 'UniPro — CRM, ERP, SaaS & Autonomous AI Agents Engineering',
      description:
        'Custom CRM, ERP, multi-tenant SaaS platforms, and Autonomous AI Agents engineered by UniPro’s 40+ IT specialists with 8+ years of delivery.',
      canonicalUrl: pageUrl,
    };
  }
  if (section === 'technology') {
    return {
      title: 'UniPro — E-Commerce, Marketplaces, Landing Pages, SEO & Paid Ads',
      description:
        '120+ local and 60+ global launches across E-Commerce stores, multi-vendor Marketplaces, Landing pages, technical SEO optimization, Meta Ads, and Google Ads.',
      canonicalUrl: pageUrl,
    };
  }
  if (section === 'consulting') {
    return {
      title: 'UniPro — 40+ IT Specialists & Global Partner Engineering Pods',
      description:
        'Partner with UniPro’s 40+ multidisciplinary IT specialists trusted by 20+ local partner companies and 4 international partners.',
      canonicalUrl: pageUrl,
    };
  }
  if (section === 'faq') {
    return {
      title: 'UniPro FAQ — CRM, ERP, SaaS, AI Agents & Agile IT Methodology',
      description:
        'Frequently asked questions covering UniPro’s 2-week Agile sprints, CRM/ERP/SaaS builds, AI Agent integrations, SEO, Meta/Google Ads, and partner models.',
      canonicalUrl: pageUrl,
    };
  }
  return {
    title: 'UniPro — CRM, ERP, SaaS, AI Agents & E-Commerce',
    description:
      'UniPro IT company: 8+ years, 40+ specialists, 120+ local & 60+ global projects in CRM, ERP, SaaS, AI Agents, E-Commerce, Marketplaces, SEO, Meta & Google Ads.',
    canonicalUrl: pageUrl,
  };
}

/**
 * Builds granular Schema.org JSON-LD metadata tailored to the active landing section
 * so search crawlers index specific offerings (CRM, ERP, SaaS, AI Agents, E-Commerce, SEO, FAQ)
 * with linked Organization, OfferCatalog, Service, and BreadcrumbList graphs as the user scrolls.
 */
export function buildActiveSectionJsonLd(
  section: ActiveSectionId,
  pageUrl: string,
): Record<string, unknown> {
  const organization = buildOrganizationNode(pageUrl);
  const seoMeta = getActiveSectionSeoMeta(section, pageUrl);

  if (section === 'education') {
    const services = createEnterpriseServices(pageUrl);
    return {
      '@context': 'https://schema.org',
      '@graph': [
        organization,
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#education`,
          url: pageUrl,
          name: seoMeta.title,
          description: seoMeta.description,
          about: { '@id': `${pageUrl}#organization` },
          breadcrumb: buildBreadcrumbList(pageUrl, 'CRM, ERP, SaaS & AI Agents', 'education'),
        },
        {
          '@type': 'OfferCatalog',
          name: 'Enterprise Software & AI Engineering Catalog',
          itemListElement: services.map((service) => ({
            '@type': 'Offer',
            itemOffered: { '@id': service['@id'] },
          })),
        },
        ...services,
      ],
    };
  }

  if (section === 'technology') {
    const services = createCommerceAndGrowthServices(pageUrl);
    return {
      '@context': 'https://schema.org',
      '@graph': [
        organization,
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#technology`,
          url: pageUrl,
          name: seoMeta.title,
          description: seoMeta.description,
          about: { '@id': `${pageUrl}#organization` },
          breadcrumb: buildBreadcrumbList(pageUrl, 'E-Commerce, SEO & Paid Ads', 'technology'),
        },
        {
          '@type': 'OfferCatalog',
          name: 'Commerce & Digital Growth Catalog',
          itemListElement: services.map((service) => ({
            '@type': 'Offer',
            itemOffered: { '@id': service['@id'] },
          })),
        },
        ...services,
      ],
    };
  }

  if (section === 'consulting') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        organization,
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#consulting`,
          url: pageUrl,
          name: seoMeta.title,
          description: seoMeta.description,
          about: { '@id': `${pageUrl}#organization` },
          breadcrumb: buildBreadcrumbList(pageUrl, 'Partners & 40+ IT Team', 'consulting'),
        },
        {
          '@type': 'Service',
          '@id': `${pageUrl}#service-full-cycle-it`,
          name: 'Full-Cycle Custom IT Engineering & Dedicated Pods',
          serviceType: 'End-to-End IT Outsourcing & Architecture Advisory',
          category: 'Custom IT Services',
          serviceOutput: 'Dedicated Cross-Functional Software, DevOps, AI & Growth Product Teams',
          description:
            '40+ multidisciplinary specialists supporting 20+ local partner companies and 4 international partner networks with turnkey SLA delivery.',
          areaServed: ['Local', 'Global'],
          audience: { '@type': 'BusinessAudience', audienceType: 'Enterprise & Growth Partners' },
          provider: { '@id': `${pageUrl}#organization` },
          offers: {
            '@type': 'Offer',
            availability: 'https://schema.org/InStock',
            priceCurrency: 'USD',
            url: `${pageUrl}#consulting`,
          },
        },
      ],
    };
  }

  if (section === 'faq') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        organization,
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#faq`,
          url: pageUrl,
          name: seoMeta.title,
          description: seoMeta.description,
          about: { '@id': `${pageUrl}#organization` },
          breadcrumb: buildBreadcrumbList(pageUrl, 'Frequently Asked Questions', 'faq'),
        },
        {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#faq-page`,
          mainEntity: FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    };
  }

  // Hero / Opening / Final IT Overview — full unified OfferCatalog covering CRM, ERP, SaaS, AI Agents & Growth
  const allServices = [
    ...createEnterpriseServices(pageUrl),
    ...createCommerceAndGrowthServices(pageUrl),
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      organization,
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#${section === 'final' ? 'identity' : 'hero'}`,
        url: pageUrl,
        name: seoMeta.title,
        description: seoMeta.description,
        about: { '@id': `${pageUrl}#organization` },
      },
      {
        '@type': 'OfferCatalog',
        name: 'UniPro Full-Spectrum IT Services Catalog',
        itemListElement: allServices.map((service) => ({
          '@type': 'Offer',
          itemOffered: { '@id': service['@id'] },
        })),
      },
      ...allServices,
    ],
  };
}
