package com.manarah.common.util;

import com.manarah.common.exception.ApiExceptions.BadRequestException;

/**
 * Phone numbers as people type them: Latin or Arabic-Indic digits, spaces, dashes, brackets and a leading +.
 * Anything else (letters, a stray symbol) is refused, and a number needs 7 to 15 digits (the E.164 limit), so a
 * landline, an Egyptian mobile and an international number all pass while "abc" does not.
 */
public final class Phones {
    private Phones() {}

    /** A trimmed phone with Arabic-Indic digits turned Latin, or null when blank. */
    public static String optional(String raw) {
        if (raw == null || raw.isBlank()) return null;
        StringBuilder out = new StringBuilder();
        for (char ch : raw.trim().toCharArray()) {
            if (ch >= '٠' && ch <= '٩') out.append((char) ('0' + ch - '٠'));
            else if (ch >= '۰' && ch <= '۹') out.append((char) ('0' + ch - '۰'));
            else out.append(ch);
        }
        String s = out.toString();
        if (!s.matches("\\+?[0-9 ()\\-]+")) throw new BadRequestException("رقم التليفون لازم يكون أرقام بس");
        long digits = s.chars().filter(Character::isDigit).count();
        if (digits < 7 || digits > 15) throw new BadRequestException("رقم التليفون من ٧ لحد ١٥ رقم");
        return s;
    }

    /** Like {@link #optional} but the number must be there. */
    public static String required(String raw) {
        if (raw == null || raw.isBlank()) throw new BadRequestException("رقم الهاتف مطلوب");
        return optional(raw);
    }
}
