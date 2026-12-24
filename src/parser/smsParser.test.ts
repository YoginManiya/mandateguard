import { describe, expect, it } from 'vitest'
import { buildSampleSmsInbox } from '../data/sampleSms'
import { parseIngestDeepLink } from '../utils/mobileBridge'
import { computeShieldStats, reconcileMandates } from './reconciler'
import { parseAndroidBackupXml, parseRawBatch, parseSmsMessage } from './smsParser'

describe('smsParser — Privacy Shield', () => {
  it('blocks OTP messages immediately and never stores raw OTP digits', () => {
    const res = parseSmsMessage({
      sender: 'AD-HDFCBK',
      body: '482910 is your OTP for login to HDFC NetBanking. DO NOT SHARE this one time password.',
      timestamp: Date.now(),
    })
    expect(res.eventType).toBe('ignored_otp')
    expect(res.redactedBody).not.toContain('482910')
    expect(res.amount).toBeNull()
  })

  it('blocks promotional personal loan spam without mandate signal', () => {
    const res = parseSmsMessage({
      sender: 'CP-LOANIN',
      body: 'Congratulations! Pre-approved instant personal loan upto Rs.5,00,000 at zero processing fee. Apply now!',
      timestamp: Date.now(),
    })
    expect(res.eventType).toBe('ignored_promo')
  })

  it('masks long account numbers while preserving last 4 digits and UPI VPA handles', () => {
    const res = parseSmsMessage({
      sender: 'AD-HDFCBK',
      body: 'Pre-Debit Notification: Rs.499.00 towards Spotify will be debited from account 50100123456789 via spot@okhdfcbank. Contact help@company.com.',
      timestamp: Date.now(),
    })
    expect(res.eventType).toBe('pre_debit')
    expect(res.redactedBody).toContain('••••6789')
    expect(res.redactedBody).not.toContain('50100123456789')
    expect(res.redactedBody).toContain('[email-redacted]')
    expect(res.redactedBody).toContain('spot@okhdfcbank')
    expect(res.privacyRedactions).toBeGreaterThanOrEqual(2)
  })
})

describe('smsParser — Indian Bank & UPI AutoPay Extraction', () => {
  it('parses RBI 24h Pre-Debit Notification with non-peak execution window', () => {
    const now = new Date('2026-12-24T08:00:00Z').getTime()
    const res = parseSmsMessage({
      sender: 'VM-SBIINB',
      body: 'Dear UPI User, Pre-Debit Notification: UPI AutoPay for ZEE5 yearly debit of Rs.1199.00 is scheduled on 25-Dec-2026 between 1:00 PM to 5:00 PM from A/c *9034 via PhonePe. Ref: zee5.rzp@ybl',
      timestamp: now,
    })
    expect(res.eventType).toBe('pre_debit')
    expect(res.issuer).toBe('State Bank of India')
    expect(res.merchantKey).toBe('zee5')
    expect(res.amount).toBe(1199)
    expect(res.dueDate).toBe('2026-12-25')
    expect(res.upiApp).toBe('PhonePe')
    expect(res.maskedAccount).toBe('••9034')
    expect(res.executionWindow).toContain('1:00 PM')
    expect(res.frequency).toBe('yearly')
  })

  it('detects ₹1/₹2 trial setup mandates and max cap limit', () => {
    const res = parseSmsMessage({
      sender: 'JK-ICICIB',
      body: 'UPI-Mandate created for Rs.2.00 towards Google One / Gemini AI student offer trial via Google Pay. Max limit Rs.1950.00 monthly. UMN: gpay.gem9821@okhdfcbank.',
      timestamp: Date.now(),
    })
    expect(res.eventType).toBe('mandate_created')
    expect(res.isTrialHint).toBe(true)
    expect(res.amount).toBe(2)
    expect(res.maxAmount).toBe(1950)
    expect(res.merchantKey).toBe('google-one-gemini')
  })

  it('extracts previous & revised amounts for price hike SMS', () => {
    const res = parseSmsMessage({
      sender: 'AD-HDFCBK',
      body: 'Pre-Debit Notification: Your Standing Instruction for NETFLIX INDIA monthly plan has been revised from Rs.649.00 to Rs.799.00 and will be debited on 28-Dec-2026 on Credit Card XX7742.',
      timestamp: new Date('2026-12-24T08:00:00Z').getTime(),
    })
    expect(res.eventType).toBe('pre_debit')
    expect(res.rail).toBe('credit_card_si')
    expect(res.previousAmountHint).toBe(649)
    expect(res.amount).toBe(799)
    expect(res.merchantKey).toBe('netflix')
  })

  it('parses Android SMS Backup & Restore XML files', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<smses count="2">
  <sms address="AD-HDFCBK" date="1766534400000" body="Rs.119.00 auto-debited via UPI AutoPay towards Spotify monthly from A/c XX1234." />
  <sms address="VK-OTP" date="1766534400000" body="123456 is your OTP. Do not share with anyone." />
</smses>`
    const parsed = parseAndroidBackupXml(xml)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].eventType).toBe('debit_executed')
    expect(parsed[0].merchantKey).toBe('spotify')
    expect(parsed[1].eventType).toBe('ignored_otp')
  })

  it('parses multi-SMS pasted raw batches separated by blank lines or ---', () => {
    const raw = `From: AD-HDFCBK
Your UPI AutoPay mandate towards Canva Pro (Rs.500.00 monthly) has been paused.
---
From: AX-AXISBK
Your UPI AutoPay mandate towards JioHotstar has been revoked successfully.`
    const res = parseRawBatch(raw)
    expect(res).toHaveLength(2)
    expect(res[0].eventType).toBe('mandate_paused')
    expect(res[1].eventType).toBe('mandate_revoked')
  })
})

describe('reconciler — Risk & Lifecycle Intelligence', () => {
  it('flags trial conversion, price hike, duplicate, zombie debit, and 24h PDN in sample inbox', () => {
    const events = buildSampleSmsInbox().map((s) => parseSmsMessage(s))
    const mandates = reconcileMandates(events, [])
    const stats = computeShieldStats(events)

    expect(stats.otpsBlocked).toBe(2)
    expect(stats.promosBlocked).toBe(2)

    const gemini = mandates.find((m) => m.merchantKey === 'google-one-gemini')
    expect(gemini?.riskFlags).toContain('trial_converting')
    expect(gemini?.riskFlags).toContain('pdn_24h_urgent')
    expect(gemini?.amount).toBe(1950)

    const zee5 = mandates.find((m) => m.merchantKey === 'zee5')
    expect(zee5?.riskFlags).toContain('pdn_24h_urgent')

    const netflix = mandates.find((m) => m.merchantKey === 'netflix')
    expect(netflix?.riskFlags).toContain('price_hike')
    expect(netflix?.previousAmount).toBe(649)
    expect(netflix?.amount).toBe(799)

    const canvaMandates = mandates.filter((m) => m.merchantKey === 'canva')
    expect(canvaMandates.length).toBe(2)
    expect(canvaMandates.every((m) => m.riskFlags.includes('duplicate'))).toBe(true)

    const cult = mandates.find((m) => m.merchantKey === 'cultfit')
    expect(cult?.riskFlags).toContain('zombie_charge')

    const zerodha = mandates.find((m) => m.merchantKey === 'zerodha-coin')
    expect(zerodha?.isEssential).toBe(true)
  })
})

describe('mobileBridge — iOS Shortcuts & Deep Link Ingest', () => {
  it('parses mandateguard://ingest URL forwarded from iOS Shortcuts', () => {
    const url =
      'mandateguard://ingest?sender=AD-HDFCBK&body=' +
      encodeURIComponent('Pre-Debit Notification: Rs.1950.00 towards ChatGPT Plus will be debited tomorrow.')
    const input = parseIngestDeepLink(url)
    expect(input).not.toBeNull()
    expect(input?.sender).toBe('AD-HDFCBK')
    const parsed = parseSmsMessage(input!)
    expect(parsed.eventType).toBe('pre_debit')
    expect(parsed.merchantKey).toBe('chatgpt')
    expect(parsed.amount).toBe(1950)
  })

  it('rejects non-mandateguard URLs or empty bodies', () => {
    expect(parseIngestDeepLink('https://example.com/?body=hello')).toBeNull()
    expect(parseIngestDeepLink('mandateguard://ingest?sender=HDFC')).toBeNull()
  })
})

import { DEFAULT_RULE_PACK, validateRulePack } from './rulePack'
import { createLearnedTemplate } from './templateLearner'

describe('Universal Format-Resilient Parser — Bank Format Drift Stress Tests', () => {
  it('ignores Avl Bal & Credit Limit decoys in reordered 2027 terse alerts', () => {
    const res = parseSmsMessage({
      sender: 'AD-HDFCBK',
      body: 'HDFC: ₹799 recurring Netflix 28Dec. Avl Bal ₹85,420.50. A/c XX4821',
      timestamp: new Date('2026-12-24T08:00:00Z').getTime(),
    })
    expect(res.eventType).toBe('pre_debit')
    expect(res.merchantKey).toBe('netflix')
    expect(res.amount).toBe(799)
    expect(res.amount).not.toBe(85420.5)
    expect(res.dueDate).toBe('2026-12-28')
    expect(res.maskedAccount).toBe('••4821')
    expect(res.confidence).toBeGreaterThanOrEqual(0.7)
    expect(res.needsReview).toBe(false)
  })

  it('parses Hinglish AutoPay alerts without English trigger phrases', () => {
    const res = parseSmsMessage({
      sender: 'VM-AXISBK',
      body: 'Alert: Aapka Spotify autopay Rs 119 kal kat jayega from A/c XX6612.',
      timestamp: new Date('2026-12-24T08:00:00Z').getTime(),
    })
    expect(res.eventType).toBe('pre_debit')
    expect(res.merchantKey).toBe('spotify')
    expect(res.amount).toBe(119)
    expect(res.dueDate).toBe('2026-12-25')
  })

  it('parses raw bank HTML email alerts (.eml) for post-Jan-2027 <=₹500 debits', () => {
    const res = parseSmsMessage({
      sender: 'alerts@icicibank.com',
      body: 'Subject: UPI AutoPay Pre-Debit Alert\n<html><body><div>Dear Customer, Your mandate of <b>&#8377;299.00</b> towards JioHotstar is scheduled on 27-Dec-2026 via PhonePe. Avl Bal: Rs.42,100.</div></body></html>',
      timestamp: new Date('2026-12-24T08:00:00Z').getTime(),
    })
    expect(res.channel).toBe('email')
    expect(res.eventType).toBe('pre_debit')
    expect(res.merchantKey).toBe('jiohotstar')
    expect(res.amount).toBe(299)
    expect(res.dueDate).toBe('2026-12-27')
    expect(res.upiApp).toBe('PhonePe')
  })

  it('parses international USD / EUR recurring subscriptions', () => {
    const res = parseSmsMessage({
      sender: 'AX-SBICRD',
      body: 'Alert: Auto-renewal of $20.00 at OpenAI tomorrow on Card XX9012. Monthly plan.',
      timestamp: new Date('2026-12-24T08:00:00Z').getTime(),
    })
    expect(res.eventType).toBe('pre_debit')
    expect(res.currency).toBe('USD')
    expect(res.amount).toBe(20)
    expect(res.merchantKey).toBe('chatgpt')
  })

  it('learns unseen bank formats via PII-free structural templates and parses future alerts at 96% confidence', () => {
    const unseen = 'NEWBNK Notice [SI-88421]: Rs.399.00 streambox subscription cycle 29/12.'
    const before = parseSmsMessage({
      sender: 'VK-NEWBNK',
      body: unseen,
      timestamp: new Date('2026-12-24T08:00:00Z').getTime(),
    })
    expect(before.needsReview).toBe(true)

    const tpl = createLearnedTemplate({
      sender: 'VK-NEWBNK',
      body: unseen,
      eventType: 'pre_debit',
      merchantName: 'StreamBox',
      frequency: 'monthly',
    })
    // Ensures PII/real amount is NOT stored inside the skeleton!
    expect(tpl.skeleton).not.toContain('399')

    const nextMonth = parseSmsMessage(
      {
        sender: 'VK-NEWBNK',
        body: 'NEWBNK Notice [SI-99210]: Rs.449.00 streambox subscription cycle 29/01.',
        timestamp: new Date('2027-01-25T08:00:00Z').getTime(),
      },
      { learnedTemplates: [tpl] }
    )
    expect(nextMonth.parseMethod).toBe('learned_template')
    expect(nextMonth.confidence).toBe(0.96)
    expect(nextMonth.merchantNormalized).toBe('StreamBox')
    expect(nextMonth.amount).toBe(449)
    expect(nextMonth.needsReview).toBe(false)
  })

  it('validates custom hot-updatable rule packs safely', () => {
    expect(validateRulePack({ version: '2027.1.0' })).toBeNull()
    const valid = validateRulePack({ ...DEFAULT_RULE_PACK, version: '2027.1.0' })
    expect(valid?.version).toBe('2027.1.0')
  })
})

import { HUB_APPS } from '../data/myUpiApps'
import { draftsToMandates, parsePortalMandateList } from './portalImporter'

describe('MyUPI Hub & Portal List Importer (Dec 2026)', () => {
  it('lists all 20 official NPCI MyUPI apps and flags GPay as non-MyUPI', () => {
    const myUpiApps = HUB_APPS.filter((a) => a.supportsMyUpi)
    expect(myUpiApps.length).toBe(20)
    const gpay = HUB_APPS.find((a) => a.id === 'gpay')
    expect(gpay?.supportsMyUpi).toBe(false)
    const bhim = HUB_APPS.find((a) => a.id === 'bhim')
    expect(bhim?.supportsMyUpi).toBe(true)
    expect(bhim?.androidPackage).toBe('in.org.npci.upiapp')
  })

  it('parses copied MyUPI/GPay/SIHUB mandate lines into Mandate objects', () => {
    const sample = `Netflix - ₹649 - Monthly - Active
Spotify ₹119 monthly Paytm
ZEE5 Rs 1199 yearly paused
Canva Pro | 500 | PhonePe | 2026-12-28`
    const drafts = parsePortalMandateList(sample, 'BHIM')
    expect(drafts).toHaveLength(4)
    expect(drafts[0].merchantName).toBe('Netflix')
    expect(drafts[0].amount).toBe(649)
    expect(drafts[1].upiApp).toBe('Paytm')
    expect(drafts[2].status).toBe('paused')
    expect(drafts[2].frequency).toBe('yearly')
    expect(drafts[3].nextDueDate).toBe('2026-12-28')

    const mandates = draftsToMandates(drafts)
    expect(mandates).toHaveLength(4)
    expect(mandates[0].yearlyCost).toBe(649 * 12)
  })
})
