package com.manarah.student;

import com.manarah.student.domain.AcademicStatus;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class StudentMetricsTest {

    @Test
    void nothingRecordedIsNoDataRatherThanZero() {
        assertThat(StudentMetricsService.overall(null, null, null)).isNull();
        assertThat(StudentMetricsService.attendanceRate(Map.of())).isNull();
        assertThat(AcademicStatus.fromOverall(null)).isEqualTo(AcademicStatus.NO_DATA);
    }

    @Test
    void theOverallIsWeightedOverWhatExists() {
        assertThat(StudentMetricsService.overall(100.0, null, null)).isEqualTo(100.0);
        assertThat(StudentMetricsService.overall(null, null, 100.0)).isEqualTo(100.0);
        assertThat(StudentMetricsService.overall(80.0, 60.0, null)).isCloseTo((0.60 * 80 + 0.25 * 60) / 0.85, org.assertj.core.data.Offset.offset(1e-9));
        assertThat(StudentMetricsService.overall(80.0, 60.0, 40.0)).isCloseTo(69.0, org.assertj.core.data.Offset.offset(1e-9));
        // A real zero still counts.
        assertThat(StudentMetricsService.overall(0.0, null, 100.0)).isCloseTo(20.0, org.assertj.core.data.Offset.offset(1e-9));
    }

    @Test
    void anExcusedAbsenceDoesNotLowerAttendance() {
        assertThat(StudentMetricsService.attendanceRate(Map.of("PRESENT", 2L, "LATE", 1L, "ABSENT", 1L, "EXCUSED", 4L))).isEqualTo(75.0);
        assertThat(StudentMetricsService.attendanceRate(Map.of("EXCUSED", 3L))).isNull();
    }
}
