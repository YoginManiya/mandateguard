import type { RawSmsInput } from '../types/mandate'

function daysOffset(days: number): number {
  return Date.now() + days * 24 * 60 * 60 * 1000
}

function fmtDate(offsetDays: number): string {
  const dt = new Date(daysOffset(offsetDays))
  const day = String(dt.getDate()).padStart(2, '0')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${day}-${months[dt.getMonth()]}-${dt.getFullYear()}`
}

/**
 * Realistic Indian bank, UPI AutoPay, Card SI, and Privacy Shield demo inbox.
 * Dates are anchored dynamically to today so 24-hour RBI PDN countdowns stay live.
 */
export function buildSampleSmsInbox(): RawSmsInput[] {
  return [
    // 1. Free Trial → Paid Conversion (Gemini AI student offer, 24h PDN urgent!)
    {
      sender: 'AD-HDFCBK',
      timestamp: daysOffset(-364),
      source: 'demo',
      body: `UPI-Mandate created successfully for Rs.2.00 towards Google One / Gemini AI student offer trial via Google Pay. Max limit Rs.1950.00 monthly. A/c XX4821. UMN: gpay.gem9821@okhdfcbank.`,
    },
    {
      sender: 'AD-HDFCBK',
      timestamp: daysOffset(-0.2),
      source: 'demo',
      body: `Pre-Debit Notification: Your UPI AutoPay mandate of Rs.1950.00 towards Google One / Gemini AI will be debited on ${fmtDate(1)} before 10:00 AM from A/c XX4821 via Google Pay. UMN: gpay.gem9821@okhdfcbank.`,
    },

    // 2. Forgotten Zee5 Annual AutoPay PDN (24h RBI Alert!)
    {
      sender: 'VM-SBIINB',
      timestamp: daysOffset(-0.1),
      source: 'demo',
      body: `Dear UPI User, Pre-Debit Notification: UPI AutoPay for ZEE5 yearly debit of Rs.1199.00 is scheduled on ${fmtDate(1)} between 1:00 PM to 5:00 PM from A/c *9034 via PhonePe. Ref: zee5.rzp@ybl`,
    },

    // 3. Netflix Price Hike (HDFC Credit Card Standing Instruction)
    {
      sender: 'AD-HDFCBK',
      timestamp: daysOffset(-26),
      source: 'demo',
      body: `Alert: Rs.649.00 auto-debited via Standing Instruction on HDFC Credit Card XX7742 towards NETFLIX INDIA on ${fmtDate(-26)}. SI Ref: SIHDFC882910.`,
    },
    {
      sender: 'AD-HDFCBK',
      timestamp: daysOffset(-0.5),
      source: 'demo',
      body: `Pre-Debit Notification: Your Standing Instruction for NETFLIX INDIA monthly plan has been revised from Rs.649.00 to Rs.799.00 and will be debited on ${fmtDate(4)} on Credit Card XX7742. SI Ref: SIHDFC882910.`,
    },

    // 4. Duplicate Canva Pro Mandates across GPay & PhonePe!
    {
      sender: 'JK-ICICIB',
      timestamp: daysOffset(-18),
      source: 'demo',
      body: `Rs.500.00 debited from ICICI A/c XX3190 on ${fmtDate(-18)} towards Canva Pro monthly UPI AutoPay via Google Pay. Max limit Rs.2000.00. UMN: canva.gp441@okicici.`,
    },
    {
      sender: 'AX-AXISBK',
      timestamp: daysOffset(-12),
      source: 'demo',
      body: `UPI AutoPay of Rs.500.00 executed successfully towards Canva Pro monthly via PhonePe from Axis Bank A/c XX6612 on ${fmtDate(-12)}. UMN: canva.pp882@ybl.`,
    },

    // 5. Zombie Charge after cancellation! (Cult.fit / Fitness)
    {
      sender: 'AD-KOTAKB',
      timestamp: daysOffset(-15),
      source: 'demo',
      body: `Your UPI AutoPay mandate towards Cult.fit (Rs.2499.00 monthly) on Kotak A/c XX5108 has been cancelled successfully. Ref: KTK990211.`,
    },
    {
      sender: 'AD-KOTAKB',
      timestamp: daysOffset(-2),
      source: 'demo',
      body: `Rs.2499.00 auto-debited via UPI AutoPay towards Cult.fit from Kotak A/c XX5108 on ${fmtDate(-2)} after 9:30 PM. Ref: KTK990211.`,
    },

    // 6. Spotify steady AutoPay
    {
      sender: 'JK-ICICIB',
      timestamp: daysOffset(-21),
      source: 'demo',
      body: `Rs.119.00 auto-debited from ICICI A/c XX3190 on ${fmtDate(-21)} towards Spotify India monthly AutoPay via Paytm. UMN: spot.pytm102@paytm.`,
    },

    // 7. JioHotstar Paused Mandate
    {
      sender: 'AX-AXISBK',
      timestamp: daysOffset(-6),
      source: 'demo',
      body: `Your UPI AutoPay mandate of Rs.299.00 quarterly towards JioHotstar on Axis A/c XX6612 has been paused successfully. Ref: HSTR77310.`,
    },

    // 8. Zerodha Coin SIP (Essential financial mandate)
    {
      sender: 'AD-HDFCBK',
      timestamp: daysOffset(-14),
      source: 'demo',
      body: `Rs.5000.00 debited via eNACH mandate towards Zerodha Coin SIP monthly on ${fmtDate(-14)} from HDFC A/c XX4821. UMRN: HDFC702291820.`,
    },

    // 9. Privacy Shield proof: OTPs & Loan Spam (MUST be auto-blocked!)
    {
      sender: 'AD-HDFCBK',
      timestamp: daysOffset(-0.3),
      source: 'demo',
      body: `482910 is your OTP for login to HDFC NetBanking. DO NOT SHARE this one time password with anyone.`,
    },
    {
      sender: 'VK-PAYTMB',
      timestamp: daysOffset(-1),
      source: 'demo',
      body: `Your verification code is 771024 for Paytm sign-in. Do not share with anyone.`,
    },
    {
      sender: 'CP-LOANIN',
      timestamp: daysOffset(-3),
      source: 'demo',
      body: `Congratulations! Pre-approved instant personal loan upto Rs.5,00,000 at zero processing fee. Apply now!`,
    },
    {
      sender: 'JM-SHOPSY',
      timestamp: daysOffset(-5),
      source: 'demo',
      body: `Flat 60% off! Limited period offer — claim your voucher and win cashback today.`,
    },
  ]
}

export const QUICK_TEST_TEMPLATES = [
  {
    label: '24h Trial Alert',
    sender: 'AD-HDFCBK',
    body: `Pre-Debit Notification: Your UPI AutoPay mandate of Rs.1950.00 towards ChatGPT Plus (OpenAI) trial renewal will be debited on ${fmtDate(1)} before 10:00 AM from A/c XX4821 via Google Pay.`,
  },
  {
    label: '₹1 Trial Setup',
    sender: 'JK-ICICIB',
    body: `UPI-Mandate created for Rs.1.00 towards Adobe Creative Cloud free trial. Max limit Rs.4230.00 monthly via PhonePe. UMN: adobe.trial@ybl`,
  },
  {
    label: 'Price Hike SMS',
    sender: 'AX-AXISBK',
    body: `Alert: Your Credit Card XX9012 Standing Instruction for YouTube Premium monthly has been revised from Rs.129.00 to Rs.189.00 and will be debited on ${fmtDate(3)}.`,
  },
  {
    label: 'OTP (Blocked!)',
    sender: 'AD-HDFCBK',
    body: `914820 is your OTP for card transaction of Rs.500. DO NOT SHARE this one time password with anyone.`,
  },
  {
    label: 'Loan Spam (Blocked!)',
    sender: 'VM-FINAPP',
    body: `Pre-approved instant personal loan upto Rs.3,00,000 at lowest EMI. Apply now!`,
  },
]
