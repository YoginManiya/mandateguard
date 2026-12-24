package app.mandateguard.mobile;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * On-device privacy filter executed BEFORE any notification/SMS reaches local storage or WebView.
 * Drops OTPs, verification codes, personal chats, and promotional spam immediately in memory.
 */
public final class PrivacyFilter {
    private static final Pattern KNOWN_BANK_SENDER = Pattern.compile(
        "(HDFCBK|ICICIB|SBIINB|SBIPSG|SBICRD|AXISBK|KOTAKB|IDFCFB|INDUSB|YESBNK|FEDBNK|PNBSMS|BOBTXN|CANBNK|AMEXIN|PHONPE|GPAY|PAYTMB|NPCI|UPI|RAZORPAY|SIHUB)",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern OTP_PATTERN = Pattern.compile(
        "\\b(otp|one[\\s-]?time[\\s-]?password|verification\\s+code|login\\s+code|security\\s+code|do\\s+not\\s+share|secret\\s+code|mpin|cvv)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern MANDATE_SIGNAL = Pattern.compile(
        "\\b(autopay|auto[\\s-]?debit|auto[\\s-]?pay|e[\\s-]?mandate|mandate|pre[\\s-]?debit|standing\\s+instruction|recurring|enach|nach|sihub|subscription|renew(al|ed)?)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern PROMO_PATTERN = Pattern.compile(
        "\\b(pre[\\s-]?approved|instant\\s+(personal\\s+)?loan|flat\\s+\\d+%?\\s+off|win\\s+cashback|claim\\s+(your\\s+)?voucher|apply\\s+now|limited\\s+period\\s+offer)\\b",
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
        String lower = body.toLowerCase();
        boolean hasCurrency = lower.contains("rs") || lower.contains("inr") || body.contains("₹");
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
