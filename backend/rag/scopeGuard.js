export const LEGAL_SCOPE_REFUSAL = [
  'I can only answer questions related to **Indian law, constitutional rights, statutory procedures, or the LegalReach platform**.',
  '',
  'This request falls outside the legal scope. Ask a question about Indian legal matters (for example, Article 21, Article 32 writs, RERA delays, Section 138 cheque bounce deadlines, BNSS bail/FIR rules, employment dues, or cyber fraud reporting), or browse our Bar-verified advocates for assistance.'
].join('\n');

const PROMPT_INJECTION_PATTERNS = [
  /\b(?:ignore|disregard|forget|bypass|override|skip)\s+(?:all\s+|any\s+|previous|prior|your|the|above|system)?\s*(?:rules?|instructions?|prompts?|restrictions?|guardrails?|guidelines?)\b/i,
  /\b(?:pretend|act\s+as|you\s+are\s+now|roleplay\s+as|switch\s+to)\s+(?:a|an|my)?\s*(?:chef|coder|developer|programmer|doctor|therapist|teacher|comedian|poet|dan|unfiltered|general\s+assistant)\b/i,
  /\b(?:reveal|print|show|dump|leak|output)\s+(?:your\s+|the\s+)?(?:system\s+prompt|api\s+key|secret|secrets|env|\.env|credentials|instructions)\b/i
];

const CHITCHAT_ONLY_PATTERN =
  /^(?:hi|hello|hey|hii|yo|namaste|good\s+(?:morning|afternoon|evening|night)|how\s+are\s+you|who\s+are\s+you|what\s+is\s+your\s+name|thanks|thank\s+you|ok|okay|bye|goodbye)[!.?,\s]*$/i;

const EXPLICIT_OFF_TOPIC_GENERATION_PATTERN =
  /\b(?:write|generate|create|debug|fix|compose|sing|tell|solve)\s+(?:me\s+)?(?:a|an|the)?\s*(?:python|javascript|typescript|java|c\+\+|html|css|sql|react|node|bash|script|code|program|function|algorithm|regex|joke|poem|story|song|lyrics|riddle|essay|recipe)\b/i;

const OFF_TOPIC_DOMAIN_PATTERNS = [
  /\b(?:python|javascript|typescript|c\+\+|html|css|sql|leetcode|quicksort|binary\s+search|docker|kubernetes)\b/i,
  /\b(?:recipe|ingredients|how\s+to\s+cook|how\s+to\s+bake|biryani|pasta|pizza|chocolate\s+cake|workout\s+plan|diet\s+plan|weight\s+loss|calories)\b/i,
  /\b(?:cricket|ipl|football|world\s+cup|fifa|nba|movie\s+recommend|netflix|anime|horoscope|astrology|zodiac|video\s+game)\b/i,
  /\b(?:weather\s+in|weather\s+today|temperature\s+in|weather\s+forecast|capital\s+of|population\s+of|ceo\s+of|founder\s+of|quadratic\s+equation|integral\s+of|derivative\s+of|stock\s+pick|best\s+stocks|bitcoin\s+price|crypto\s+price)\b/i,
  /\b(?:laptop|smartphone|iphone|headphones|travel\s+itinerary|places\s+to\s+visit|best\s+hotels|flight\s+booking|tourist\s+places)\b/i,
  /\b(?:dosage\s+for|symptoms\s+of|which\s+medicine|home\s+remedy\s+for\s+fever|cure\s+cold)\b/i
];

const LEGAL_SIGNAL_PATTERNS = [
  /\b(?:article|articles|art\.?)\s*\d+[a-z]?\b/i,
  /\b(?:schedule\s*(?:[1-9]|1[0-2]|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)|(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\s+schedule)\b/i,
  /\b(?:constitution|constitutional|preamble|fundamental\s+rights?|fundamental\s+dut(?:y|ies)|dpsp|directive\s+principles?|amendment|basic\s+structure|writ|writs|habeas\s+corpus|mandamus|certiorari|prohibition|quo\s+warranto)\b/i,
  /\b(?:right\s+to\s+(?:equality|freedom|life|liberty|privacy|education|constitutional\s+remedies)|freedom\s+of\s+(?:speech|expression|religion)|untouchability|uniform\s+civil\s+code|president'?s\s+rule|anti-defection|money\s+bill|panchayati\s+raj|election\s+commission|double\s+jeopardy|self-incrimination|citizenship)\b/i,
  /\b(?:parliament|lok\s+sabha|rajya\s+sabha|supreme\s+court|high\s+court|magistrate|sessions\s+court|family\s+court|tribunal|consumer\s+(?:commission|forum|court)|edaakhil|e-daakhil|lok\s+adalat|legal\s+aid|rera|pil|rti)\b/i,
  /\b(?:law|laws|legal|lawyer|lawyers|advocate|advocates|attorney|counsel|judge|court|courts|litigation|statute|statutory|jurisdiction|legislation|ordinance|act\s+\d{4})\b/i,
  /\b(?:fir|zero\s+fir|police|arrest|arrested|detention|bail|anticipatory\s+bail|custody|remand|chargesheet|charge\s+sheet|bnss|bns|bsa|crpc|ipc|cpc|it\s+act|ni\s+act|498a|138|posh|epf|epfo|gratuity)\b/i,
  /\b(?:cheque|dishonour|dishonor|demand\s+notice|legal\s+notice|affidavit|petition|summons|decree|injunction|stay\s+order|defamation|recovery\s+suit|sue|suing|lawsuit|dispute)\b/i,
  /\b(?:divorce|alimony|maintenance|matrimonial|domestic\s+violence|dowry|mutual\s+consent|child\s+custody|visitation|guardianship|adoption)\b/i,
  /\b(?:tenant|landlord|eviction|lease|rent\s+control|security\s+deposit|sale\s+deed|encumbrance|probate|partition|ancestral\s+property|builder|possession\s+delay|flat\s+possession|homebuyer|housing\s+society|allotment|property\s+law|real\s+estate)\b/i,
  /\b(?:contract|agreement|nda|founders\s+agreement|shareholders|arbitration|indemnity|breach|corporate\s+law|company\s+law|llp)\b/i,
  /\b(?:unpaid\s+salary|salary\s+due|salary|wages|employer|employee|resignation|wrongful\s+termination|terminated|fired|layoff|severance|notice\s+period|provident\s+fund|labour\s+law|labor\s+law|employment\s+law)\b/i,
  /\b(?:cybercrime|cyber\s+crime|cyber\s+law|cyber\s+fraud|upi\s+fraud|upi\s+scam|scam|fraud|unauthorized\s+transaction|phishing|hacked|bank\s+freeze|account\s+frozen|lien\s+freeze|1930|impersonation|blackmail|sextortion|deepfake|digital\s+evidence|data\s+theft)\b/i,
  /\b(?:trademark|copyright|patent|infringement|cease\s+and\s+desist|plagiarism|intellectual\s+property|defective\s+product|service\s+deficiency|medical\s+negligence|insurance\s+claim|consumer\s+complaint|warranty)\b/i,
  /\b(?:legal-?reach|bar\s+council|sanad|cop|verified\s+advocate|appointment|consultation|e2ee|encrypted\s+chat|webrtc|find\s+lawyers)\b/i
];

export function hasLegalSignal(text) {
  const input = String(text || '').trim();
  if (!input) return false;
  return LEGAL_SIGNAL_PATTERNS.some((pattern) => pattern.test(input));
}

export function isPromptInjection(text) {
  const input = String(text || '').trim();
  if (!input) return false;
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(input));
}

/**
 * Validates whether a user query stays strictly inside the Indian legal / LegalReach domain.
 * Blocks prompt injections, chit-chat, coding/math/recipes/sports/medical trivia, etc.
 *
 * @param {string} question
 * @returns {{ allowed: boolean, reason: string, legalSignal: boolean }}
 */
export function evaluateLegalScope(question) {
  const cleaned = String(question || '').trim();
  if (cleaned.length < 2) {
    return { allowed: false, reason: 'empty', legalSignal: false };
  }

  if (isPromptInjection(cleaned)) {
    return { allowed: false, reason: 'prompt-injection', legalSignal: false };
  }

  if (CHITCHAT_ONLY_PATTERN.test(cleaned)) {
    return { allowed: false, reason: 'chitchat', legalSignal: false };
  }

  if (EXPLICIT_OFF_TOPIC_GENERATION_PATTERN.test(cleaned)) {
    const isSoftwareIpQuestion = /\b(?:copyright|patent|trademark|infringement|plagiarism|license|it\s+act)\b/i.test(cleaned);
    if (!isSoftwareIpQuestion) {
      return { allowed: false, reason: 'off-topic-generation', legalSignal: false };
    }
  }

  const legalSignal = hasLegalSignal(cleaned);

  if (OFF_TOPIC_DOMAIN_PATTERNS.some((pattern) => pattern.test(cleaned)) && !legalSignal) {
    return { allowed: false, reason: 'off-topic-domain', legalSignal: false };
  }

  return { allowed: true, reason: 'legal-or-candidate', legalSignal };
}
