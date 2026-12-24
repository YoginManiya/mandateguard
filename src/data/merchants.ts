import type { Category, MerchantProfile } from '../types/mandate'

export const MERCHANT_PROFILES: MerchantProfile[] = [
  {
    key: 'google-one-gemini',
    name: 'Google One / Gemini AI',
    category: 'AI & Productivity',
    aliases: ['google one', 'gemini', 'google ai', 'googlecloud', 'googleplay google'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'google-play',
    officialCancelUrl: 'https://one.google.com/settings',
    accent: '#2563EB',
    monogram: 'G1',
  },
  {
    key: 'google-play',
    name: 'Google Play',
    category: 'Entertainment',
    aliases: ['google play', 'googleplay', 'gplaystore', 'google india digital', 'gpay.play'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'google-play',
    officialCancelUrl: 'https://play.google.com/store/account/subscriptions',
    accent: '#059669',
    monogram: 'GP',
  },
  {
    key: 'netflix',
    name: 'Netflix',
    category: 'Entertainment',
    aliases: ['netflix', 'netflix india', 'netflix.com', 'nflx'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'sihub-hdfc',
    officialCancelUrl: 'https://www.netflix.com/cancelplan',
    accent: '#DC2626',
    monogram: 'NF',
  },
  {
    key: 'zee5',
    name: 'ZEE5',
    category: 'Entertainment',
    aliases: ['zee5', 'zee entertainment', 'zee5.rzp', 'zee5com'],
    defaultFrequency: 'yearly',
    cancelGuideId: 'npci-upihelp',
    officialCancelUrl: 'https://www.zee5.com/myaccount/subscription',
    accent: '#7C3AED',
    monogram: 'Z5',
  },
  {
    key: 'jiohotstar',
    name: 'JioHotstar',
    category: 'Entertainment',
    aliases: ['hotstar', 'jiohotstar', 'disney+ hotstar', 'disneyhotstar', 'novi digital'],
    defaultFrequency: 'quarterly',
    cancelGuideId: 'npci-upihelp',
    officialCancelUrl: 'https://www.hotstar.com/in/mypage',
    accent: '#0284C7',
    monogram: 'JH',
  },
  {
    key: 'amazon-prime',
    name: 'Amazon Prime',
    category: 'Entertainment',
    aliases: ['amazon prime', 'primevideo', 'prime video', 'amazonpay prime', 'amzn prime'],
    defaultFrequency: 'yearly',
    cancelGuideId: 'npci-upihelp',
    officialCancelUrl: 'https://www.amazon.in/mc/manageprime',
    accent: '#0F766E',
    monogram: 'AP',
  },
  {
    key: 'spotify',
    name: 'Spotify',
    category: 'Entertainment',
    aliases: ['spotify', 'spotify india', 'spotifyab'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    officialCancelUrl: 'https://www.spotify.com/in-en/account/overview/',
    accent: '#16A34A',
    monogram: 'SP',
  },
  {
    key: 'youtube-premium',
    name: 'YouTube Premium',
    category: 'Entertainment',
    aliases: ['youtube premium', 'youtube', 'yt premium', 'google youtube'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'google-play',
    officialCancelUrl: 'https://www.youtube.com/paid_memberships',
    accent: '#E11D48',
    monogram: 'YT',
  },
  {
    key: 'chatgpt',
    name: 'ChatGPT Plus (OpenAI)',
    category: 'AI & Productivity',
    aliases: ['chatgpt', 'openai', 'openai llc', 'chatgpt plus'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    officialCancelUrl: 'https://chatgpt.com/',
    accent: '#0F172A',
    monogram: 'AI',
  },
  {
    key: 'claude',
    name: 'Claude Pro (Anthropic)',
    category: 'AI & Productivity',
    aliases: ['claude', 'anthropic'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    accent: '#B45309',
    monogram: 'CL',
  },
  {
    key: 'canva',
    name: 'Canva Pro',
    category: 'AI & Productivity',
    aliases: ['canva', 'canva pty', 'canva pro', 'canva.rzp'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    officialCancelUrl: 'https://www.canva.com/settings/billing-and-teams',
    accent: '#0891B2',
    monogram: 'CV',
  },
  {
    key: 'adobe',
    name: 'Adobe Creative Cloud',
    category: 'AI & Productivity',
    aliases: ['adobe', 'adobe systems', 'creative cloud'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'sihub-hdfc',
    accent: '#DC2626',
    monogram: 'AD',
  },
  {
    key: 'microsoft-365',
    name: 'Microsoft 365',
    category: 'Cloud & Dev',
    aliases: ['microsoft', 'office 365', 'onedrive', 'msft'],
    defaultFrequency: 'yearly',
    cancelGuideId: 'sihub-hdfc',
    accent: '#2563EB',
    monogram: 'MS',
  },
  {
    key: 'apple-icloud',
    name: 'Apple iCloud+ / Media',
    category: 'Cloud & Dev',
    aliases: ['apple', 'icloud', 'apple.com/bill', 'itunes', 'app store', 'apple media'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'apple-store',
    officialCancelUrl: 'https://support.apple.com/en-in/HT202039',
    accent: '#334155',
    monogram: 'AP',
  },
  {
    key: 'github',
    name: 'GitHub',
    category: 'Cloud & Dev',
    aliases: ['github', 'github inc', 'copilot'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'sihub-hdfc',
    accent: '#18181B',
    monogram: 'GH',
  },
  {
    key: 'zerodha-coin',
    name: 'Zerodha Coin SIP',
    category: 'Finance & SIP',
    aliases: ['zerodha', 'zerodha coin', 'indian clearing corp', 'iccl sip', 'coin sip'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'enach-bank',
    accent: '#2563EB',
    monogram: 'ZC',
  },
  {
    key: 'groww-sip',
    name: 'Groww Mutual Fund SIP',
    category: 'Finance & SIP',
    aliases: ['groww', 'nextbillion', 'groww sip'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    accent: '#059669',
    monogram: 'GW',
  },
  {
    key: 'cultfit',
    name: 'Cult.fit / Fitness',
    category: 'Fitness & Health',
    aliases: ['cult.fit', 'cultfit', 'curefit', 'cure.fit', 'gold gym', 'anytime fitness'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    accent: '#EA580C',
    monogram: 'CF',
  },
  {
    key: 'swiggy-one',
    name: 'Swiggy One',
    category: 'Food & Shopping',
    aliases: ['swiggy', 'swiggy one', 'bundl technologies'],
    defaultFrequency: 'quarterly',
    cancelGuideId: 'npci-upihelp',
    accent: '#F97316',
    monogram: 'SW',
  },
  {
    key: 'zomato-gold',
    name: 'Zomato Gold',
    category: 'Food & Shopping',
    aliases: ['zomato', 'zomato gold', 'eternal ltd'],
    defaultFrequency: 'quarterly',
    cancelGuideId: 'npci-upihelp',
    accent: '#E11D48',
    monogram: 'ZM',
  },
  {
    key: 'airtel',
    name: 'Airtel Postpaid / Fiber',
    category: 'Telecom & Bills',
    aliases: ['airtel', 'bharti airtel', 'airtel fiber', 'airtel postpaid'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    accent: '#DC2626',
    monogram: 'AT',
  },
  {
    key: 'jio-fiber',
    name: 'Jio Fiber / Postpaid',
    category: 'Telecom & Bills',
    aliases: ['jio fiber', 'jiofiber', 'reliance jio', 'jio postpaid'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    accent: '#1D4ED8',
    monogram: 'JF',
  },
  {
    key: 'snapmint',
    name: 'Snapmint EMI',
    category: 'Finance & SIP',
    aliases: ['snapmint'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    accent: '#0D9488',
    monogram: 'SM',
  },
  {
    key: 'duolingo',
    name: 'Duolingo Super',
    category: 'Education',
    aliases: ['duolingo'],
    defaultFrequency: 'yearly',
    cancelGuideId: 'google-play',
    accent: '#16A34A',
    monogram: 'DL',
  },
  {
    key: 'coursera',
    name: 'Coursera Plus',
    category: 'Education',
    aliases: ['coursera'],
    defaultFrequency: 'monthly',
    cancelGuideId: 'npci-upihelp',
    accent: '#2563EB',
    monogram: 'CR',
  },
]

export const CATEGORY_COLORS: Record<Category, string> = {
  'Entertainment': '#0F766E',
  'AI & Productivity': '#2563EB',
  'Cloud & Dev': '#475569',
  'Food & Shopping': '#EA580C',
  'Finance & SIP': '#059669',
  'Fitness & Health': '#D97706',
  'Telecom & Bills': '#0891B2',
  'Education': '#4F46E5',
  'Other': '#64748B',
}

export function slugifyMerchant(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/@[a-z0-9._-]+/g, '')
    .replace(/\b(pvt|ltd|limited|india|private|llc|inc|com|rzp|pay|upi|autopay|mandate|si)\b/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'unknown-merchant'
}

export function matchMerchantProfile(rawMerchant: string | null | undefined, fullBody = ''): MerchantProfile | null {
  const haystack = `${rawMerchant || ''} ${fullBody}`.toLowerCase()
  const cleanRaw = (rawMerchant || '').toLowerCase()

  // First try exact/direct match against extracted raw merchant name
  if (cleanRaw) {
    for (const profile of MERCHANT_PROFILES) {
      if (profile.aliases.some((alias) => cleanRaw.includes(alias))) {
        return profile
      }
    }
  }
  // Fallback to scanning full message body
  for (const profile of MERCHANT_PROFILES) {
    if (profile.aliases.some((alias) => haystack.includes(alias))) {
      return profile
    }
  }
  return null
}

export function getMerchantProfileByKey(key: string): MerchantProfile | undefined {
  return MERCHANT_PROFILES.find((p) => p.key === key)
}

export function normalizeDisplayName(raw: string): string {
  const cleaned = raw
    .replace(/@[a-z0-9._-]+/g, '')
    .replace(/\.(rzp|payu|cf|razorpay|in|com)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return 'Unknown Merchant'
  return cleaned
    .split(' ')
    .slice(0, 4)
    .map((word) => (word.length <= 2 ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1).toLowerCase()))
    .join(' ')
}

export function getMonogram(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '??'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}
