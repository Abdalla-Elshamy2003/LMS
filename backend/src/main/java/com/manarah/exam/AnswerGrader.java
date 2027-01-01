package com.manarah.exam;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Marks one answer against its key. Exams and lesson questions share it, so the same answer always gets the same mark. */
public final class AnswerGrader {

    private AnswerGrader() {
    }

    public static boolean usesOptions(String type) {
        return "MCQ".equals(type) || "TRUE_FALSE".equals(type) || "MULTI_SELECT".equals(type);
    }

    /** True or false for anything the system can mark; null for an essay, which waits for a teacher. */
    public static Boolean isCorrect(String type, String correctAnswer, Collection<Long> correctOptions,
                                    String answerText, List<Long> selectedOptions) {
        if (usesOptions(type)) {
            return !correctOptions.isEmpty() && selectedOptions != null
                    && new HashSet<>(correctOptions).equals(new HashSet<>(selectedOptions));
        }
        // An essay left blank has nothing for the teacher to read.
        if ("ESSAY".equals(type)) return answerText == null || answerText.isBlank() ? Boolean.FALSE : null;
        if (correctAnswer == null || answerText == null || answerText.isBlank()) return false;
        if ("NUMERIC".equals(type)) return sameNumber(correctAnswer, answerText);
        return alternatives(correctAnswer).contains(normalize(answerText));
    }

    private static boolean sameNumber(String expected, String got) {
        try {
            return Math.abs(Double.parseDouble(normalizeDigits(expected).trim()) - Double.parseDouble(normalizeDigits(got).trim())) < 1e-6;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    /** A model answer may list alternatives separated by "|": any one of them is right. */
    private static Set<String> alternatives(String correctAnswer) {
        Set<String> set = new HashSet<>();
        for (String part : correctAnswer.split("\\|")) if (!part.isBlank()) set.add(normalize(part));
        return set;
    }

    /** Case, whitespace, Arabic diacritics/hamza variants and Arabic-Indic digits are ignored when comparing. */
    private static String normalize(String s) {
        String n = normalizeDigits(s).trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
        n = n.replaceAll("[\\u064B-\\u0652\\u0640]", "");
        return n.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ة', 'ه').replace('ى', 'ي');
    }

    private static String normalizeDigits(String s) {
        StringBuilder b = new StringBuilder(s.length());
        for (char c : s.toCharArray()) {
            if (c >= '٠' && c <= '٩') b.append((char) ('0' + (c - '٠')));
            else if (c >= '۰' && c <= '۹') b.append((char) ('0' + (c - '۰')));
            else if (c == '٫') b.append('.');
            else b.append(c);
        }
        return b.toString();
    }
}
