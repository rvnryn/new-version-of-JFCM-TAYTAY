package com.jfcm.portal.repository;

import com.jfcm.portal.entity.TalkVideo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TalkVideoRepository extends JpaRepository<TalkVideo, Long> {

    List<TalkVideo> findAllByStatusOrderByUploadedAtDesc(String status);

    List<TalkVideo> findAllByOrderByUploadedAtDesc();

    Optional<TalkVideo> findByYoutubeVideoId(String youtubeVideoId);
}
