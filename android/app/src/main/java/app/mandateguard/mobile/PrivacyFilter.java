package app.mandateguard.mobile;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Format-independent on-device privacy filter executed BEFORE any notification/SMS reaches local storage.
 * Drops OTPs, verification codes, personal chats, and promotional spam immediately in memory.
 * Supports English + Hinglish + multi-currency + RBI Jan 2027 email/UPI alerts (<= ₹500).
 */
public final class PrivacyFilter {
    private static final Pattern KNOWN_BANK_SENDER = Pattern.compile(
        "(HDFC|ICICI|SBI|AXIS|KOTAK|IDFC|INDUS|YESB|FEDB|PNB|BOB|CANB|AIRP|AMEX|PHONPE|GPAY|PAYTM|NPCI|UPI|RAZORPAY|SIHUB|APPLE|GOOGLE)",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern OTP_PATTERN = Pattern.compile(
        "\\b(otp|one[\\s-]?time[\\s-]?password|verification\\s+code|login\\s+code|security\\s+code|do\\s+not\\s+share|secret\\s+code|passcode|mpin|cvv)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern MANDATE_SIGNAL = Pattern.compile(
        "\\b(autopay|auto[\\s-]?debit|auto[\\s-]?pay|auto[\\s-]?renew|e[\\s-]?mandate|mandate|pre[\\s-]?debit|standing\\s+inst|recurring|enach|nach|ecs|sihub|subscription|renew(al|ed|s)?|kat\\s+jayega|katne\\s+wala|trial\\s+ends)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern PROMO_PATTERN = Pattern.compile(
        "\\b(pre[\\s-]?approved|instant\\s+(personal\\s+)?loan|flat\\s+\\d+%?\\s+off|win\\s+cashback|claim\\s+(your\\s+)?voucher|apply\\s+now|limited\\s+period\\s+offer)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern CURRENCY_PATTERN = Pattern.compile(
        "(rs\\.?|inr|₹|usd|\\$|eur|€|gbp|£)\\s*\\d",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern LONG_DIGITS = Pattern.compile("\\b\\d{6,14}(\\d{4})\\b");
    private static final Pattern CODE_DIGITS = Pattern.compile("(?i)(code|pin|otp)[\\s:=-]*\\d{4,8}");

    private PrivacyFilter() {}

    public static boolean shouldProcess(String sender, String body) {
        if (body == null || body.trim().isEmpty()) return false;
        if (OTP_PATTERN.matcher(body).find()) return false;
        boolean hasMandate = MANDATE_SIGNAL.matcher(body).find();
        if (PROMO_PATTERN.matcher(body).find() && !hasMandate) return false;
        if (!hasMandate) return false;

        boolean knownSender = sender != null && KNOWN_BANK_SENDER.matcher(sender).find();
        boolean hasCurrency = CURRENCY_PATTERN.matcher(body).find();
        return knownSender || hasCurrency;
    }

    public static String redactSensitive(String body) {
        Matcher m = LONG_DIGITS.matcher(body);
        StringBuffer sb = new StringBuffer();
        while (m.find()) {
            m.appendReplacement(sb, "••••" + m.group(1));
        }
        m.appendTail(sb);
        return CODE_DIGITS.matcher(sb.toString()).replaceAll("$1 [REDACTED]").trim();
    }
}
