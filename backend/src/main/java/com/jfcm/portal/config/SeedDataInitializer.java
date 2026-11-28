package com.jfcm.portal.config;

import com.jfcm.portal.entity.AppUser;
import com.jfcm.portal.entity.MaterialFile;
import com.jfcm.portal.entity.TalkVideo;
import com.jfcm.portal.repository.AppUserRepository;
import com.jfcm.portal.repository.MaterialFileRepository;
import com.jfcm.portal.repository.TalkVideoRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** Creates the first administrator once, so a fresh Neon database is usable immediately. */
@Component
public class SeedDataInitializer implements ApplicationRunner {

    private final AppUserRepository users;
    private final MaterialFileRepository materials;
    private final TalkVideoRepository talks;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    @Value("${app.seed-admin.enabled:true}")
    private boolean seedAdmin;

    @Value("${app.seed-admin.password:Admin@12345}")
    private String seedPassword;

    @Value("${app.seed-sample-data:false}")
    private boolean seedSamples;

    public SeedDataInitializer(AppUserRepository users,
                               MaterialFileRepository materials,
                               TalkVideoRepository talks) {
        this.users = users;
        this.materials = materials;
        this.talks = talks;
    }

    @Override
    public void run(ApplicationArguments arguments) {
        if (seedAdmin && users.count() == 0) {
            AppUser admin = new AppUser();
            admin.setFullName("Ministry Admin");
            admin.setUsername("admin");
            admin.setEmail("admin@jfcm.local");
            admin.setPasswordHash(encoder.encode(seedPassword));
            admin.setRole("admin");
            admin.setActive(true);
            users.save(admin);
        }

        if (seedSamples && materials.count() == 0 && talks.count() == 0) {
            seedMaterial("teaching", "Sample teaching.pdf");
            seedMaterial("sow1", "SOW1 - Foundations.pdf");
            seedMaterial("sow2", "SOW2 - Growing as a worker.pdf");

            TalkVideo video = new TalkVideo();
            video.setTitle("Welcome to JFCM Talks");
            video.setYoutubeVideoId("dQw4w9WgXcQ");
            video.setYoutubeLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
            video.setThumbnailUrl("https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg");
            video.setTopic("General");
            video.setStatus("active");
            video.setUploadedAt(Instant.now().minus(1, ChronoUnit.DAYS));
            talks.save(video);
        }
    }

    private void seedMaterial(String library, String name) {
        MaterialFile material = new MaterialFile();
        material.setLibrary(library);
        material.setFileId("sample-" + library);
        material.setName(name);
        material.setMimeType("application/pdf");
        material.setSize(1_240_000L);
        material.setDescription("Title: " + name.replace(".pdf", "") + " | Category: General");
        material.setCreatedAt(Instant.now().minus(2, ChronoUnit.DAYS));
        materials.save(material);
    }
}
