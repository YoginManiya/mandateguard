import type { CancelPlaybook, PaymentRail } from '../types/mandate'

export const CANCEL_PLAYBOOKS: CancelPlaybook[] = [
  {
    id: 'npci-upihelp',
    title: 'NPCI MyUPI Cross-App Mandate Manager',
    shortLabel: 'NPCI MyUPI',
    portalName: 'MyUPI (BHIM / PhonePe / Paytm)',
    url: 'https://upihelp.npci.org.in/',
    railGroup: 'upi',
    estimatedTime: '1 min',
    steps: [
      'As of Dec 2026, NPCI moved MyUPI off website OTP login and into 20 supported UPI & bank apps (no OTP required!).',
      'Open BHIM (shortest: Home → MyUPI), PhonePe (? Help → MyUPI), or Paytm (Profile → Settings → MyUPI).',
      'View active UPI AutoPay mandates across ALL apps in one list — including Google Pay, Amazon Pay & CRED!',
      'Select any unwanted mandate to Pause or Revoke it permanently.',
    ],
    tip: 'Google Pay is NOT on NPCI\'s MyUPI list yet — open BHIM or PhonePe MyUPI instead to manage your Google Pay mandates too!',
  },
  {
    id: 'gpay-autopay',
    title: 'Google Pay (GPay) AutoPay Revoke',
    shortLabel: 'Google Pay',
    portalName: 'Google Pay App',
    url: 'https://support.google.com/pay/india/answer/10802375',
    railGroup: 'upi',
    estimatedTime: '1 min',
    steps: [
      'Open Google Pay and tap your profile picture in the top-right corner.',
      'Tap "Autopay" under the payment methods / account section.',
      'Select the merchant under the "Live" tab.',
      'Tap "Cancel autopay" or "Pause", then confirm using your UPI PIN.',
    ],
    tip: 'Important: If a debit is scheduled within the same day, GPay may temporarily block revocation until after execution window.',
  },
  {
    id: 'phonepe-autopay',
    title: 'PhonePe AutoPay Cancellation',
    shortLabel: 'PhonePe',
    portalName: 'PhonePe App',
    url: 'https://www.phonepe.com/how-to-pay/pay-by-upi/autopay/',
    railGroup: 'upi',
    estimatedTime: '1 min',
    steps: [
      'Open PhonePe and tap your profile avatar (top-left).',
      'Under "Payment Management", tap "Autopay".',
      'Choose the active subscription/merchant you want to stop.',
      'Tap "Delete Autopay" or "Pause", then confirm with your UPI PIN.',
    ],
    tip: 'Also cancel inside the merchant app so they do not keep retrying or suspend your account unexpectedly.',
  },
  {
    id: 'paytm-autopay',
    title: 'Paytm Automatic Payments Cancel',
    shortLabel: 'Paytm',
    portalName: 'Paytm App',
    url: 'https://paytm.com/',
    railGroup: 'upi',
    estimatedTime: '1 min',
    steps: [
      'Open Paytm and tap your profile photo → "UPI & Payment Settings".',
      'Open "Automatic Payments" / "UPI Automatic Payments".',
      'Select the active merchant mandate.',
      'Tap "Cancel Automatic Payment" and enter your UPI PIN to confirm.',
    ],
    tip: 'If Paytm fails to cancel an unknown mandate, revoke it directly from upihelp.npci.org.in or call your bank to block the mandate.',
  },
  {
    id: 'bhim-autopay',
    title: 'BHIM UPI Mandate Revoke',
    shortLabel: 'BHIM UPI',
    portalName: 'BHIM App',
    url: 'https://www.bhimupi.org.in/',
    railGroup: 'upi',
    estimatedTime: '1 min',
    steps: [
      'Open BHIM and tap "Mandates" on the home screen.',
      'Switch to the "Active" tab and tap the merchant mandate.',
      'Choose "Revoke" (permanent) or "Pause" (temporary) and confirm with your UPI PIN.',
    ],
    tip: 'Keep a screenshot of the revoked status confirmation screen.',
  },
  {
    id: 'sihub-hdfc',
    title: 'HDFC Bank Card E-Mandate (SIHUB)',
    shortLabel: 'HDFC SIHUB',
    portalName: 'sihub.in / HDFC Cards',
    url: 'https://www.sihub.in/managesi/hdfcbank',
    railGroup: 'card',
    estimatedTime: '3 min',
    steps: [
      'Visit HDFC Bank SIHUB portal (or log into NetBanking → Cards → SmartHub / Standing Instructions).',
      'Register/sign in with your email and mobile number linked to your HDFC card.',
      'Add your active Credit or Debit Card to view all registered recurring merchants.',
      'Click "Cancel" or "Modify" (you can also lower the maximum debit amount or set an early end date).',
    ],
    tip: 'RBI rules mean banks cannot cancel merchant card SI on your behalf over phone in most cases — SIHUB is the fastest self-service route.',
  },
  {
    id: 'sihub-icici',
    title: 'ICICI Bank Card E-Mandate (SIHUB)',
    shortLabel: 'ICICI SIHUB',
    portalName: 'sihub.in / ICICI',
    url: 'https://www.sihub.in/managesi/icici',
    railGroup: 'card',
    estimatedTime: '3 min',
    steps: [
      'Open sihub.in/managesi/icici (or iMobile Pay → Cards → Manage Standing Instructions).',
      'Sign in with OTP verification and link your ICICI Credit/Debit Card.',
      'View active e-mandates and tap "Cancel" or "Pause" on the unwanted merchant.',
    ],
    tip: 'Check both your primary and add-on card numbers if a recurring charge does not appear immediately.',
  },
  {
    id: 'sihub-sbi',
    title: 'SBI Card & Debit Card Standing Instructions',
    shortLabel: 'SBI SIHUB',
    portalName: 'sihub.in / SBI Card',
    url: 'https://www.sihub.in/managesi/sbi',
    railGroup: 'card',
    estimatedTime: '3 min',
    steps: [
      'For SBI Debit Cards, sign in to sihub.in/managesi/sbi.',
      'For SBI Credit Cards, log in to the SBI Card app → Services → Standing Instruction / E-Mandate.',
      'Select the merchant mandate and click "Cancel" or lower the permitted amount.',
    ],
    tip: 'Save the cancellation reference SMS from SBI so you can dispute any post-cancellation debit.',
  },
  {
    id: 'sihub-axis',
    title: 'Axis Bank Card E-Mandate (SIHUB)',
    shortLabel: 'Axis SIHUB',
    portalName: 'sihub.in / Axis',
    url: 'https://www.sihub.in/managesi/axisbank',
    railGroup: 'card',
    estimatedTime: '3 min',
    steps: [
      'Go to Axis Bank SIHUB portal (sihub.in/managesi/axisbank).',
      'Sign in with your mobile OTP and verify your card.',
      'Open the active mandates list and delete the unwanted standing instruction.',
    ],
    tip: 'Axis also lets you temporarily pause international or online card transactions in the Axis Mobile app.',
  },
  {
    id: 'sihub-kotak',
    title: 'Kotak Bank Card E-Mandate (SIHUB)',
    shortLabel: 'Kotak SIHUB',
    portalName: 'sihub.in / Kotak',
    url: 'https://www.sihub.in/managesi/kotak',
    railGroup: 'card',
    estimatedTime: '3 min',
    steps: [
      'Open sihub.in/managesi/kotak or Kotak811/Kotak Mobile Banking → Cards → E-Mandates.',
      'Authenticate with OTP and select your Credit/Debit Card.',
      'Click "Cancel" or "Set End Date" on the recurring merchant.',
    ],
    tip: 'After cancelling on SIHUB, check your email for a formal mandate termination notice.',
  },
  {
    id: 'sihub-federal',
    title: 'Federal Bank Card E-Mandate (SIHUB)',
    shortLabel: 'Federal SIHUB',
    portalName: 'sihub.in / Federal',
    url: 'https://www.sihub.in/managesi/federal',
    railGroup: 'card',
    estimatedTime: '3 min',
    steps: [
      'Visit sihub.in/managesi/federal.',
      'Log in with your registered phone number and card details.',
      'Select the active standing instruction and click "Cancel".',
    ],
    tip: 'You can also reduce the debit cap to ₹1 to prevent surprise higher renewals.',
  },
  {
    id: 'sihub-indusind',
    title: 'IndusInd Bank Card E-Mandate (SIHUB)',
    shortLabel: 'IndusInd SIHUB',
    portalName: 'sihub.in / IndusInd',
    url: 'https://www.sihub.in/managesi/indusinddebit',
    railGroup: 'card',
    estimatedTime: '3 min',
    steps: [
      'Visit sihub.in/managesi/indusinddebit (or IndusMobile app for Credit Cards).',
      'Authenticate with OTP and view all active recurring mandates.',
      'Tap "Cancel Mandate" and confirm.',
    ],
    tip: 'Always revoke at least 24 hours before the scheduled renewal date.',
  },
  {
    id: 'google-play',
    title: 'Google Play Store Subscriptions',
    shortLabel: 'Google Play',
    portalName: 'play.google.com',
    url: 'https://play.google.com/store/account/subscriptions',
    railGroup: 'store',
    estimatedTime: '1 min',
    steps: [
      'Open Google Play Store → tap your profile icon (top-right).',
      'Tap "Payments & subscriptions" → "Subscriptions".',
      'Select the app (e.g., Google One / Gemini AI, YouTube, Canva) and tap "Cancel subscription".',
      'Double-check your UPI app AutoPay list afterward to make sure the mandate also shows cancelled.',
    ],
    tip: 'Deleting an app from your phone does NOT cancel a Google Play subscription!',
  },
  {
    id: 'apple-store',
    title: 'Apple App Store / iCloud Subscriptions',
    shortLabel: 'Apple Subscriptions',
    portalName: 'iOS Settings / Apple',
    url: 'https://support.apple.com/en-in/HT202039',
    railGroup: 'store',
    estimatedTime: '1 min',
    steps: [
      'Open Settings on your iPhone/iPad → tap your Name at the top.',
      'Tap "Subscriptions".',
      'Select the subscription and tap "Cancel Subscription" (or "Cancel Free Trial").',
    ],
    tip: 'Apple trials convert automatically if not cancelled at least 24 hours before the renewal date.',
  },
  {
    id: 'enach-bank',
    title: 'NACH / eNACH Mandate Cancellation',
    shortLabel: 'NetBanking eNACH',
    portalName: 'Bank NetBanking',
    url: 'https://www.npci.org.in/what-we-do/nach/product-overview',
    railGroup: 'card',
    estimatedTime: '5 min',
    steps: [
      'Log in to your bank NetBanking portal → Payments / Standing Instructions / NACH Mandates.',
      'Locate the mandate using the UMRN / Mandate Ref ID shown in MandateGuard.',
      'Submit a cancellation request (note: loan EMIs require lender NOC first).',
      'For rejected cancellations, contact your bank branch or raise a grievance using the Dispute Generator below.',
    ],
    tip: 'Keep the UMRN handy — both your bank and the RBI Ombudsman ask for it during disputes.',
  },
  {
    id: 'rbi-ombudsman',
    title: 'RBI Ombudsman & Unauthorized Debit Escalation',
    shortLabel: 'RBI Ombudsman',
    portalName: 'cms.rbi.org.in',
    url: 'https://cms.rbi.org.in/',
    railGroup: 'dispute',
    estimatedTime: '10 min',
    steps: [
      'First raise a UPI / Card dispute in your bank or UPI app and save the Complaint / Ticket ID.',
      'Note whether the bank failed to send the mandatory 24-hour Pre-Debit Notification (PDN) SMS.',
      'If unresolved after 30 days (or bank rejects unfairly), file a free complaint on cms.rbi.org.in.',
      'Attach screenshots of your cancellation confirmation, SMS timeline, and bank ticket ID.',
    ],
    tip: 'Under RBI E-Mandate rules, issuers must send a Pre-Debit Notification at least 24 hours before executing most recurring debits.',
  },
]

export const BANK_SIHUB_LIST = [
  { bank: 'HDFC Bank', guideId: 'sihub-hdfc', url: 'https://www.sihub.in/managesi/hdfcbank' },
  { bank: 'ICICI Bank', guideId: 'sihub-icici', url: 'https://www.sihub.in/managesi/icici' },
  { bank: 'SBI (Debit Card)', guideId: 'sihub-sbi', url: 'https://www.sihub.in/managesi/sbi' },
  { bank: 'Axis Bank', guideId: 'sihub-axis', url: 'https://www.sihub.in/managesi/axisbank' },
  { bank: 'Kotak Mahindra', guideId: 'sihub-kotak', url: 'https://www.sihub.in/managesi/kotak' },
  { bank: 'Federal Bank', guideId: 'sihub-federal', url: 'https://www.sihub.in/managesi/federal' },
  { bank: 'IndusInd Bank', guideId: 'sihub-indusind', url: 'https://www.sihub.in/managesi/indusinddebit' },
  { bank: 'Canara Bank', guideId: 'sihub-canara', url: 'https://www.sihub.in/managesi/canara' },
]

export function getPlaybookById(id: string): CancelPlaybook {
  return CANCEL_PLAYBOOKS.find((p) => p.id === id) ?? CANCEL_PLAYBOOKS[0]
}

export function getDefaultPlaybookForRail(
  rail: PaymentRail,
  issuer?: string,
  upiApp?: string | null
): string {
  if (rail === 'app_store') return 'google-play'
  if (rail === 'enach') return 'enach-bank'
  if (rail === 'credit_card_si' || rail === 'debit_card_si') {
    const iss = (issuer || '').toLowerCase()
    if (iss.includes('hdfc')) return 'sihub-hdfc'
    if (iss.includes('icici')) return 'sihub-icici'
    if (iss.includes('sbi')) return 'sihub-sbi'
    if (iss.includes('axis')) return 'sihub-axis'
    if (iss.includes('kotak')) return 'sihub-kotak'
    if (iss.includes('federal')) return 'sihub-federal'
    if (iss.includes('indusind')) return 'sihub-indusind'
    return 'sihub-hdfc'
  }
  const app = (upiApp || '').toLowerCase()
  if (app.includes('google pay') || app.includes('gpay')) return 'gpay-autopay'
  if (app.includes('phonepe')) return 'phonepe-autopay'
  if (app.includes('paytm')) return 'paytm-autopay'
  if (app.includes('bhim')) return 'bhim-autopay'
  return 'npci-upihelp'
}
