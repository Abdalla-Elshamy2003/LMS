package com.manarah.video;

import com.manarah.common.util.JobLock;
import com.manarah.course.repo.LessonMaterialRepository;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

/** Videos left behind by a server restart or a closed browser tab. */
class VideoUpkeepTest {
    private final VideoAssetRepository assets = mock(VideoAssetRepository.class);
    private final VideoStore store = mock(VideoStore.class);

    private static VideoAsset asset(String status, Duration age) {
        var a = new VideoAsset();
        a.setStatus(status); a.setStorage("LOCAL"); a.setUploadId("upload"); a.setCreatedAt(Instant.now().minus(age));
        return a;
    }

    @Test void anInterruptedVideoGetsOneMoreGoThenStaysAsUploaded() {
        var job = new VideoTranscodeJob(assets, store, mock(LessonMaterialRepository.class), mock(JobLock.class), "ffmpeg", "ffprobe", "/tmp");
        var a = asset(VideoAsset.PROCESSING, Duration.ofHours(1));
        job.resume(a);
        assertThat(a.getStatus()).isEqualTo(VideoAsset.QUEUED);
        a.setStatus(VideoAsset.PROCESSING);
        job.resume(a);
        assertThat(a.getStatus()).isEqualTo(VideoAsset.READY);
    }

    @Test void onlyUploadsAbandonedLongAgoInThisStoreAreDropped() {
        var old = asset(VideoAsset.UPLOADING, Duration.ofDays(3));
        var running = asset(VideoAsset.UPLOADING, Duration.ofHours(5));
        var elsewhere = asset(VideoAsset.UPLOADING, Duration.ofDays(3));
        elsewhere.setStorage("R2");
        when(assets.findByStatus(VideoAsset.UPLOADING)).thenReturn(List.of(old, running, elsewhere));
        when(store.name()).thenReturn("LOCAL");
        new StaleUploadJob(assets, store, mock(JobLock.class)).dropAbandoned();
        assertThat(old.getStatus()).isEqualTo(VideoAsset.ABORTED);
        assertThat(running.getStatus()).isEqualTo(VideoAsset.UPLOADING);
        verify(store, times(1)).abortUpload(any());
    }
}
