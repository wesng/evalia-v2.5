import { PrismaClient, PromptCategory, PromptScope } from '../generated/client';

const prisma = new PrismaClient();

const EVALIA_TEMPLATE_PROMPTS = [
  // DPA (Data Processing Agreement) Templates
  {
    title: "Ensure Privacy Compliance",
    content: "Analyze this DPA and highlight any clauses that do not meet GDPR or CCPA standards. Focus on data subject rights, lawful basis for processing, data retention periods, and cross-border transfer mechanisms.",
    category: PromptCategory.DPA,
    description: "Comprehensive GDPR and CCPA compliance review for Data Processing Agreements",
    tags: ["gdpr", "ccpa", "privacy", "compliance", "data-protection"]
  },
  {
    title: "Data Transfer Assessment",
    content: "Review this DPA for international data transfer provisions. Identify the legal mechanisms used (Standard Contractual Clauses, Adequacy Decisions, etc.) and assess compliance with current data protection regulations.",
    category: PromptCategory.DPA,
    description: "Specialized review for cross-border data transfer compliance",
    tags: ["data-transfer", "international", "sccs", "adequacy"]
  },
  {
    title: "Data Retention Analysis",
    content: "Examine this DPA's data retention and deletion provisions. Identify retention periods, deletion procedures, and compliance with data minimization principles. Flag any indefinite or excessive retention terms.",
    category: PromptCategory.DPA,
    description: "Focus on data lifecycle and retention compliance",
    tags: ["retention", "deletion", "data-minimization", "lifecycle"]
  },

  // SOC2 Templates
  {
    title: "Policy Check",
    content: "Review this SOC2 report and flag any risks related to access controls or encryption policy. Focus on the security criteria and identify gaps in logical access controls, system monitoring, and data protection measures.",
    category: PromptCategory.SOC2,
    description: "Comprehensive SOC2 security controls assessment",
    tags: ["soc2", "security", "access-controls", "encryption"]
  },
  {
    title: "Availability Risk Assessment",
    content: "Analyze this SOC2 report for availability and system reliability risks. Focus on backup procedures, disaster recovery, incident response capabilities, and system monitoring effectiveness.",
    category: PromptCategory.SOC2,
    description: "Specialized availability and resilience review",
    tags: ["availability", "disaster-recovery", "backup", "monitoring"]
  },
  {
    title: "Third-Party Risk Evaluation",
    content: "Examine this SOC2 report for third-party and vendor management controls. Identify how the organization manages subservice organizations, vendor assessments, and supply chain security risks.",
    category: PromptCategory.SOC2,
    description: "Vendor and supply chain security assessment",
    tags: ["third-party", "vendor-management", "supply-chain", "subservice"]
  },

  // Terms of Service Templates
  {
    title: "Terms Review",
    content: "Summarize the liability, indemnification, and governing law sections of this Terms of Service. Identify any unusual limitations of liability, broad indemnification clauses, or unfavorable jurisdiction provisions.",
    category: PromptCategory.TERMS_OF_SERVICE,
    description: "Legal terms and liability analysis for procurement decisions",
    tags: ["liability", "indemnification", "governing-law", "jurisdiction"]
  },
  {
    title: "Service Level Analysis",
    content: "Extract and analyze all service level commitments, uptime guarantees, and performance metrics from this Terms of Service. Identify remedies for service failures and any limitations on credits or damages.",
    category: PromptCategory.TERMS_OF_SERVICE,
    description: "SLA and performance commitment extraction",
    tags: ["sla", "uptime", "performance", "remedies", "credits"]
  },

  // Contract Review Templates
  {
    title: "Procurement Contract Analysis",
    content: "Analyze this contract for key procurement terms including pricing structure, payment terms, termination rights, intellectual property provisions, and change management procedures. Highlight any terms that deviate from standard commercial practices.",
    category: PromptCategory.CONTRACT_REVIEW,
    description: "Comprehensive procurement contract analysis",
    tags: ["procurement", "pricing", "termination", "ip", "change-management"]
  },
  {
    title: "Vendor Agreement Risk Review",
    content: "Review this vendor agreement for potential business risks including service dependencies, exit clauses, data portability, security requirements, and compliance obligations. Flag any red flag terms.",
    category: PromptCategory.CONTRACT_REVIEW,
    description: "Business risk assessment for vendor agreements",
    tags: ["vendor", "dependencies", "exit-clause", "portability", "red-flags"]
  },

  // Compliance Templates
  {
    title: "Regulatory Compliance Check",
    content: "Assess this document for compliance with relevant industry regulations (HIPAA, PCI DSS, SOX, etc.). Identify specific compliance requirements, control mappings, and any potential violations or gaps.",
    category: PromptCategory.COMPLIANCE,
    description: "Multi-industry regulatory compliance assessment",
    tags: ["regulatory", "hipaa", "pci-dss", "sox", "compliance-gaps"]
  },
  {
    title: "Financial Controls Assessment",
    content: "Examine this document for financial controls and audit requirements. Focus on segregation of duties, approval workflows, audit trails, and Sarbanes-Oxley compliance for financial reporting.",
    category: PromptCategory.COMPLIANCE,
    description: "Financial controls and SOX compliance review",
    tags: ["financial-controls", "sox", "segregation", "audit-trails"]
  },

  // Risk Assessment Templates
  {
    title: "Security Risk Analysis",
    content: "Conduct a comprehensive security risk assessment of this document. Identify potential vulnerabilities, threat vectors, data exposure risks, and recommendations for risk mitigation measures.",
    category: PromptCategory.RISK_ASSESSMENT,
    description: "Comprehensive security risk evaluation",
    tags: ["security-risk", "vulnerabilities", "threat-vectors", "mitigation"]
  },
  {
    title: "Business Continuity Review",
    content: "Analyze this document for business continuity and operational resilience provisions. Focus on disaster recovery, backup procedures, incident response, and service restoration capabilities.",
    category: PromptCategory.RISK_ASSESSMENT,
    description: "Business continuity and resilience assessment",
    tags: ["business-continuity", "disaster-recovery", "incident-response", "resilience"]
  },

  // Vendor Assessment Templates
  {
    title: "Vendor Security Posture",
    content: "Evaluate this vendor's security posture and capabilities. Assess their security certifications, compliance frameworks, incident history, security architecture, and ability to meet enterprise security requirements.",
    category: PromptCategory.VENDOR_ASSESSMENT,
    description: "Comprehensive vendor security evaluation",
    tags: ["vendor-security", "certifications", "security-architecture", "enterprise"]
  },
  {
    title: "Financial Stability Assessment",
    content: "Analyze this vendor's financial statements and stability indicators. Review revenue trends, debt levels, cash flow, customer concentration, and assess the risk of vendor failure or acquisition.",
    category: PromptCategory.VENDOR_ASSESSMENT,
    description: "Vendor financial health and stability review",
    tags: ["financial-stability", "revenue", "cash-flow", "vendor-risk"]
  },

  // General Purpose Templates
  {
    title: "Executive Summary Generator",
    content: "Create a concise executive summary of this document highlighting the most critical business impacts, key risks, compliance requirements, and recommended actions for senior management review.",
    category: PromptCategory.GENERAL,
    description: "Executive-level summary for leadership review",
    tags: ["executive-summary", "business-impact", "leadership", "key-risks"]
  },
  {
    title: "Action Items Extraction",
    content: "Extract all actionable items, requirements, and obligations from this document. Organize them by responsible party, timeline, and priority level. Include any compliance deadlines or critical dates.",
    category: PromptCategory.GENERAL,
    description: "Comprehensive action item and obligation extraction",
    tags: ["action-items", "obligations", "timeline", "deadlines"]
  }
];

async function main() {
  console.log('🌱 Seeding Evalia prompt library templates...');
  
  // Create Evalia template prompts (available to all organizations)
  for (const promptData of EVALIA_TEMPLATE_PROMPTS) {
    await prisma.promptLibrary.create({
      data: {
        ...promptData,
        scope: PromptScope.EVALIA,
        organizationId: 'evalia-templates', // Special org ID for platform templates
        createdBy: 'system', // System-created templates
        usageCount: Math.floor(Math.random() * 50), // Simulate some usage
      },
    });
  }

  console.log(`✅ Created ${EVALIA_TEMPLATE_PROMPTS.length} Evalia template prompts`);
  console.log('🎯 Templates include:');
  console.log('   • DPA compliance analysis');
  console.log('   • SOC2 security assessments');
  console.log('   • Contract risk reviews');
  console.log('   • Vendor evaluations');
  console.log('   • Regulatory compliance checks');
  console.log('');
  console.log('🚀 Phase 1 Complete: Enterprise prompt library foundation ready!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  }); 