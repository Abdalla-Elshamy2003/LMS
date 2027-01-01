package com.manarah.notification.channel;

/** Addresses as they may appear in a log line: enough to follow a complaint, not enough to contact anyone. */
final class Mask {
    private Mask() {}

    static String phone(String raw) {
        return raw == null || raw.length() < 4 ? "****" : "****" + raw.substring(raw.length() - 4);
    }

    static String email(String raw) {
        int at = raw == null ? -1 : raw.trim().lastIndexOf('@');
        return at < 1 ? "****" : raw.trim().charAt(0) + "***" + raw.trim().substring(at);
    }

    /** A provider's own error text may quote the address back. */
    static String within(String text, String address) {
        return text == null || address == null || address.isBlank() ? text : text.replace(address.trim(), email(address));
    }
}
