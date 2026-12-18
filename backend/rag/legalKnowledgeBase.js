/**
 * Curated general Indian legal information & LegalReach platform knowledge base
 * used for Retrieval-Augmented Generation (RAG) with explicit source citations.
 *
 * All entries provide general legal context only — never individualized legal advice.
 */
export const LEGAL_KNOWLEDGE_BASE = [
  {
    id: 'crim-fir-bail-01',
    topic: 'Criminal Defense',
    title: 'FIR Registration, Zero FIR & Bail Fundamentals',
    citation: 'Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 (secs. 173, 478-483) / CrPC Principles',
    findLawyersSpecialization: 'Criminal Defense',
    keywords: [
      'fir', 'zero fir', 'police', 'police station', 'complaint', 'arrest', 'bail',
      'anticipatory bail', 'regular bail', 'custody', 'detained', 'cognizable',
      'non cognizable', 'bnss', 'crpc', 'ipc', 'bns', 'remand', 'charge sheet'
    ],
    summary:
      'For cognizable offences in India, police must register a First Information Report (FIR) regardless of territorial jurisdiction via Zero FIR rules. Arrested or apprehending individuals have constitutional and statutory rights regarding grounds of arrest, medical examination, production before a magistrate within 24 hours, and bail applications.',
    guidancePoints: [
      'Request a free certified copy of the FIR; if refused at a local police station, written representation can be submitted to the Superintendent of Police or jurisdictional Magistrate.',
      'In anticipation of arrest in a non-bailable offence, an advocate may file for anticipatory bail before a Sessions Court or High Court under BNSS Section 482 (formerly CrPC Section 438).',
      'For occurrences prior to July 1, 2024, legacy IPC/CrPC sections may govern; subsequent matters fall under BNS/BNSS. Keep dates, written complaints, and notice copies ready for counsel.'
    ]
  },
  {
    id: 'crim-cheque-bounce-02',
    topic: 'Criminal Defense',
    title: 'Dishonoured Cheque Notices & Section 138 Timeline',
    citation: 'Negotiable Instruments Act, 1881 (Sections 138 & 142)',
    findLawyersSpecialization: 'Criminal Defense',
    keywords: [
      'cheque', 'bounce', 'dishonour', 'dishonor', '138', 'ni act', 'insufficient funds',
      'demand notice', 'payment default', 'bank memo', 'post dated cheque'
    ],
    summary:
      'When a cheque issued towards a legally enforceable debt is returned unpaid for insufficient funds or closed account, the payee must follow strict statutory deadlines under Section 138 of the Negotiable Instruments Act.',
    guidancePoints: [
      'Preserve the original cheque and bank return memo showing the exact date and reason for dishonour.',
      'A written legal demand notice must be sent to the drawer within 30 days of receiving the bank return memo.',
      'If payment is not made within 15 days of receipt of the demand notice, a complaint before the Magistrate is typically required within the next 30 days.'
    ]
  },
  {
    id: 'fam-divorce-maint-01',
    topic: 'Family Law',
    title: 'Mutual Consent Divorce, Contested Grounds & Maintenance',
    citation: 'Hindu Marriage Act, 1955 / Special Marriage Act, 1954 / BNSS Sec. 144',
    findLawyersSpecialization: 'Family Law',
    keywords: [
      'divorce', 'mutual consent', 'contested divorce', 'alimony', 'maintenance',
      'spousal support', '498a', 'domestic violence', 'cruelty', 'separation',
      'family court', 'marriage', 'matrimonial', 'cooling off'
    ],
    summary:
      'Matrimonial proceedings in India vary by applicable personal law or the Special Marriage Act, 1954. Both mutual consent separation and contested petitions address alimony, interim maintenance, and residence rights through Family Courts.',
    guidancePoints: [
      'Mutual consent divorce requires joint agreement on asset division, maintenance, and child custody, accompanied by proof of separate living for the statutory period.',
      'Maintenance claims (interim or permanent) rely on documented income, bank statements, tax returns, and household expenses submitted as income affidavits.',
      'Where domestic violence or immediate safety risks exist, temporary protection and residence orders can be sought alongside matrimonial petitions.'
    ]
  },
  {
    id: 'fam-custody-02',
    topic: 'Family Law',
    title: 'Child Custody, Guardianship & Visitation Rights',
    citation: 'Guardians and Wards Act, 1890 / Hindu Minority and Guardianship Act, 1956',
    findLawyersSpecialization: 'Family Law',
    keywords: [
      'child custody', 'custody', 'visitation', 'guardian', 'guardianship',
      'parenting plan', 'minor', 'joint custody', 'schooling', 'child support'
    ],
    summary:
      'Indian courts decide child custody and visitation applications using the paramount consideration of the minor child’s welfare, stability, schooling, and emotional well-being rather than solely parental financial means.',
    guidancePoints: [
      'Keep records showing active caregiving, school involvement, healthcare history, and stable living arrangements.',
      'Courts frequently distinguish physical custody, legal guardianship, and structured visitation schedules for the non-custodial parent.'
    ]
  },
  {
    id: 'prop-rera-delay-01',
    topic: 'Property Law',
    title: 'Builder Delay, RERA Complaints & Homebuyer Remedies',
    citation: 'Real Estate (Regulation and Development) Act, 2016 (Sections 18 & 31)',
    findLawyersSpecialization: 'Property Law',
    keywords: [
      'rera', 'builder', 'possession delay', 'flat', 'apartment', 'homebuyer',
      'refund', 'interest', 'allotment letter', 'builder buyer agreement', 'real estate'
    ],
    summary:
      'Homebuyers facing delayed possession or deviations from sanctioned plans in RERA-registered projects may pursue state RERA Adjudicating Authorities for delayed-possession interest or refund with interest.',
    guidancePoints: [
      'Collect the registered Agreement for Sale, payment receipts, allotment letter, and written builder correspondence.',
      'Check the state RERA portal for project registration status and revised completion declarations before selecting between RERA or Consumer Commission remedies.'
    ]
  },
  {
    id: 'prop-rent-title-02',
    topic: 'Property Law',
    title: 'Tenancy Disputes, Security Deposits & Property Title Due Diligence',
    citation: 'Transfer of Property Act, 1882 / Registration Act, 1908 / State Rent Control Acts',
    findLawyersSpecialization: 'Property Law',
    keywords: [
      'rent', 'tenant', 'landlord', 'lease', 'eviction', 'security deposit',
      'leave and license', 'title', 'encumbrance', 'sale deed', 'mutation',
      'registry', 'property', 'ancestral', 'partition', 'will', 'probate'
    ],
    summary:
      'Residential and commercial tenancies are governed by written leave-and-license or lease agreements and applicable state Rent Control laws. Property transfers require clear 30-year title verification, registered instruments, and municipal mutation.',
    guidancePoints: [
      'Verify an Encumbrance Certificate (EC), chain of sale deeds, approved building plans, and property tax receipts before paying purchase earnest money.',
      'For security deposit or eviction disputes, check lock-in periods, notice clauses, and stamped/registered status of leases exceeding 11 months.'
    ]
  },
  {
    id: 'corp-contract-01',
    topic: 'Corporate Law',
    title: 'Founders Agreements, NDAs & Commercial Contract Reviews',
    citation: 'Indian Contract Act, 1872 / Companies Act, 2013',
    findLawyersSpecialization: 'Corporate Law',
    keywords: [
      'contract', 'agreement', 'nda', 'founders agreement', 'shareholders',
      'equity', 'vesting', 'company', 'llp', 'incorporation', 'breach of contract',
      'indemnity', 'arbitration', 'msa', 'vendor', 'startup', 'corporate'
    ],
    summary:
      'Valid commercial contracts require clear offer, acceptance, lawful consideration, indemnity limits, IP assignment clauses, and dispute-resolution jurisdiction (litigation or arbitration) tailored under the Indian Contract Act and Companies Act.',
    guidancePoints: [
      'Review termination notice periods, limitation of liability caps, non-compete enforceability (Section 27 of the Contract Act restricts post-employment restraints), and IP ownership wording.',
      'For startups and LLPs, keep updated Memorandum/Articles of Association, SHA/Founders vesting schedules, and board resolutions organized.'
    ]
  },
  {
    id: 'labor-emp-01',
    topic: 'Labor & Employment Law',
    title: 'Wrongful Termination, Unpaid Salary, PF & Gratuity Rights',
    citation: 'Payment of Wages Act / Payment of Gratuity Act, 1972 / Industrial Disputes Act, 1947',
    findLawyersSpecialization: 'Labor & Employment Law',
    keywords: [
      'salary', 'unpaid salary', 'termination', 'fired', 'layoff', 'notice period',
      'gratuity', 'pf', 'provident fund', 'epfo', 'offer letter', 'fnf',
      'full and final', 'posh', 'harassment', 'employment', 'labor', 'labour'
    ],
    summary:
      'Employment remedies depend on whether the employee falls under workman/Shops & Establishments statutes or managerial contract terms. Statutory dues such as earned wages, EPF contributions, and gratuity (after 5 years continuous service) carry dedicated statutory mechanisms.',
    guidancePoints: [
      'Preserve appointment letters, payslips, EPF passbook records, appraisal emails, and HR termination or resignation correspondence.',
      'Unpaid salary and full-and-final settlement claims typically start with a formal demand notice, followed by Labour Commissioner conciliation or civil recovery depending on role and state law.'
    ]
  },
  {
    id: 'cyber-fraud-01',
    topic: 'Cyber Law',
    title: 'UPI Fraud, Online Scams, Impersonation & Cyber Reporting',
    citation: 'Information Technology Act, 2000 (secs. 43, 66, 66C, 66D, 66E) & RBI Zero-Liability Circular',
    findLawyersSpecialization: 'Cyber Law',
    keywords: [
      'cyber', 'upi', 'fraud', 'scam', 'phishing', 'hacked', 'account frozen',
      'bank freeze', 'lien', '1930', 'cybercrime', 'impersonation', 'blackmail',
      'sextortion', 'deepfake', 'data theft', 'it act', 'digital evidence'
    ],
    summary:
      'Time-sensitive cyber financial fraud relies on immediate bank alert and National Cybercrime Reporting (1930 helpline / cybercrime.gov.in) to freeze trailing transactions. Section 65B / BSA Section 63 rules govern admissibility of digital screenshots and transaction logs.',
    guidancePoints: [
      'Report unauthorized UPI/card debits immediately to your bank and call 1930 within the first few hours with UTR/transaction IDs so lien holds can be placed.',
      'If a bank account is frozen due to a downstream cyber lien notice, collect the acknowledgment number, police station details, and transaction trail before seeking NOC or judicial unfreezing.',
      'Do not delete chats, SMS headers, URLs, or call logs; electronic evidence requires preserved metadata.'
    ]
  },
  {
    id: 'cons-dispute-01',
    topic: 'Consumer Law',
    title: 'Consumer Complaints: Defective Goods, Insurance & E-Commerce Disputes',
    citation: 'Consumer Protection Act, 2019 (E-Daakhil & Pecuniary Jurisdiction)',
    findLawyersSpecialization: 'Consumer Law',
    keywords: [
      'consumer', 'defective', 'refund', 'insurance claim', 'e-commerce', 'edaakhil',
      'e-daakhil', 'service deficiency', 'airline', 'hospital', 'warranty', 'unfair trade'
    ],
    summary:
      'Consumers facing defective products, denied insurance claims, or deficiency in services can issue a prior written notice and file complaints online via the E-Daakhil portal before District, State, or National Consumer Commissions.',
    guidancePoints: [
      'Retain tax invoices, warranty terms, policy documents, email escalation tickets, and repair/rejection notes.',
      'Limitation for filing a consumer complaint is generally 2 years from the date the cause of action arose.'
    ]
  },
  {
    id: 'ip-rights-01',
    topic: 'Intellectual Property',
    title: 'Trademarks, Copyright Protection & Infringement Notices',
    citation: 'Trade Marks Act, 1999 / Copyright Act, 1957 / Patents Act, 1970',
    findLawyersSpecialization: 'Intellectual Property',
    keywords: [
      'trademark', 'tm', 'brand', 'logo', 'copyright', 'patent', 'infringement',
      'cease and desist', 'plagiarism', 'software ip', 'domain dispute', 'ip'
    ],
    summary:
      'Brand names, logos, and taglines are protected through trademark classes under the Trade Marks Act, while original written works, code, music, and visual art receive copyright protection upon creation with optional registration.',
    guidancePoints: [
      'Conduct a trademark public search across relevant Nice classes before filing or investing heavily in branding.',
      'Document dated proof of first commercial use, invoices, domain WHOIS records, and original source files when enforcing or defending against a cease-and-desist notice.'
    ]
  },
  {
    id: 'civil-recovery-rti-01',
    topic: 'Civil Litigation',
    title: 'Money Recovery Suits, Legal Notices & Injunctions',
    citation: 'Code of Civil Procedure, 1908 (Order XXXVII) / Limitation Act, 1963',
    findLawyersSpecialization: 'Civil Litigation',
    keywords: [
      'civil', 'recovery', 'loan', 'debt', 'legal notice', 'injunction', 'stay order',
      'suit', 'summons', 'decree', 'summary suit', 'defamation', 'specific performance'
    ],
    summary:
      'Civil disputes over unpaid loans, contract performance, property possession, or defamation typically begin with a structured legal notice stating claims and cure timelines before filing a regular or summary suit within statutory limitation periods.',
    guidancePoints: [
      'Written loan acknowledgments, promissory notes, invoices, and bank NEFT/RTGS trails enable faster Order XXXVII summary suits in appropriate cases.',
      'Most money recovery claims have a 3-year limitation period under the Limitation Act, making timely documented follow-up critical.'
    ]
  },
  {
    id: 'platform-legalreach-01',
    topic: 'LegalReach Platform',
    title: 'How LegalReach Verification, Booking, E2EE Chat & Video Work',
    citation: 'LegalReach Platform Architecture & Bar Verification Workflow',
    findLawyersSpecialization: '',
    keywords: [
      'legalreach', 'verify', 'verified', 'bar council', 'sanad', 'cop', 'book',
      'appointment', 'consultation', 'fee', 'fees', 'encrypted', 'e2ee', 'privacy',
      'chat', 'video call', 'voice', 'join', 'register', 'lawyer', 'how it works'
    ],
    summary:
      'LegalReach connects citizens with advocates whose applications include Bar Council registration details and supporting documents reviewed before approval. Consultations can be booked across audio, video, or in-person modes and continued through encrypted chat and WebRTC calling.',
    guidancePoints: [
      'Advocate onboarding collects State Bar Council enrollment numbers and verification documents (Sanad, COP, and identity KYC) for admin review before listing in the directory.',
      'Messages, attachments, and voice notes on /chat use client-side AES-GCM encryption, and 1-on-1 calls include end-to-end key verification with safety codes.',
      'Use /find-lawyers to filter verified advocates by practice area, city, experience, or fee, or /lawyer-register to apply as counsel.'
    ]
  }
];
