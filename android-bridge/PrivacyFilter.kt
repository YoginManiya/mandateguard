package com.mandateguard.bridge

/**
 * Runs strictly on-device BEFORE any message touches persistent storage or the UI bridge.
 * Immediately drops OTPs, verification codes, personal chats, and promotional spam.
 */
object PrivacyFilter {
    private val KNOWN_BANK_SENDER_REGEX = Regex(
        """(HDFCBK|ICICIB|SBIINB|SBIPSG|SBICRD|AXISBK|KOTAKB|IDFCFB|INDUSB|YESBNK|FEDBNK|PNBSMS|BOBTXN|CANBNK|AMEXIN|PHONPE|GPAY|PAYTMB|NPCI|UPI|RAZORPAY|SIHUB)""",
        RegexOption.IGNORE_CASE
    )

    private val OTP_REGEX = Regex(
        """\b(otp|one[\s-]?time[\s-]?password|verification\s+code|login\s+code|security\s+code|do\s+not\s+share|secret\s+code|mpin|cvv)\b""",
        RegexOption.IGNORE_CASE
    )

    private val MANDATE_SIGNAL_REGEX = Regex(
        """\b(autopay|auto[\s-]?debit|auto[\s-]?pay|e[\s-]?mandate|mandate|pre[\s-]?debit|standing\s+instruction|recurring|enach|nach|sihub|subscription|renew(al|ed)?)\b""",
        RegexOption.IGNORE_CASE
    )

    private val PROMO_REGEX = Regex(
        """\b(pre[\s-]?approved|instant\s+loan|flat\s+\d+%?\s+off|win\s+cashback|claim\s+voucher|apply\s+now|t&c\s+apply|limited\s+period\s+offer)\b""",
        RegexOption.IGNORE_CASE
    )

    fun shouldProcess(sender: String, body: String): Boolean {
        if (OTP_REGEX.containsMatchIn(body)) return false
        if (PROMO_REGEX.containsMatchIn(body) && !MANDATE_SIGNAL_REGEX.containsMatchIn(body)) {
            return false
        }
        val senderMatches = KNOWN_BANK_SENDER_REGEX.containsMatchIn(sender)
        val hasMandateSignal = MANDATE_SIGNAL_REGEX.containsMatchIn(body)
        return hasMandateSignal && (senderMatches || body.contains("Rs", ignoreCase = true) || body.contains("INR", ignoreCase = true) || body.contains("₹"))
    }

    fun redactSensitive(body: String): String {
        return body
            // Mask 8+ digit account/card numbers leaving last 4
            .replace(Regex("""\b\d{6,14}(\d{4})\b""")) { match -> "••••${match.groupValues[1]}" }
            // Redact stray 4-8 digit codes near OTP/PIN words just in case
            .replace(Regex("""(?i)(code|pin|otp)[\s:is-]*\d{4,8}"""), "$1 [REDACTED]")
            .trim()
    }
}
