package com.manarah.exam;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;

class AnswerGraderTest {
    private static Boolean text(String type, String key, String answer) {
        return AnswerGrader.isCorrect(type, key, List.of(), answer, null);
    }

    @Test void textIgnoresSpellingVariantsAndTakesAnyAlternative() {
        assertThat(text("SHORT_ANSWER", "القاهرة | Cairo", "  القاهره ")).isTrue();
        assertThat(text("FILL_BLANK", "القاهرة|Cairo", "CAIRO")).isTrue();
        assertThat(text("FILL_BLANK", "a|b", "a|b")).isFalse();
        assertThat(text("SHORT_ANSWER", "a", "")).isFalse();
    }

    @Test void numbersCompareByValue() {
        assertThat(text("NUMERIC", "2.5", "٢٫٥٠")).isTrue();
        assertThat(text("NUMERIC", "3", "03.0")).isTrue();
        assertThat(text("NUMERIC", "3", "three")).isFalse();
    }

    @Test void onlyAWrittenEssayWaitsForTheTeacher() {
        assertThat(text("ESSAY", null, "my view")).isNull();
        assertThat(text("ESSAY", null, "  ")).isFalse();
    }

    @Test void optionsMustMatchExactly() {
        assertThat(AnswerGrader.isCorrect("MULTI_SELECT", null, List.of(1L, 2L), null, List.of(2L, 1L))).isTrue();
        assertThat(AnswerGrader.isCorrect("MULTI_SELECT", null, List.of(1L, 2L), null, List.of(1L))).isFalse();
        assertThat(AnswerGrader.isCorrect("MCQ", null, List.of(), null, List.of())).isFalse();
    }
}
