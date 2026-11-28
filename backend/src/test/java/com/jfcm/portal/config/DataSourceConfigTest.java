package com.jfcm.portal.config;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class DataSourceConfigTest {

    @Test
    void neonPooledUrlIsConvertedForPgjdbc() {
        String url = DataSourceConfig.toJdbcUrl(
                "postgresql://neondb_owner:npg_secret@ep-abc-pooler.c-3.ap-southeast-1.aws.neon.tech/neondb"
                        + "?sslmode=require&channel_binding=require");

        assertEquals(
                "jdbc:postgresql://ep-abc-pooler.c-3.ap-southeast-1.aws.neon.tech/neondb"
                        + "?sslmode=require&prepareThreshold=0",
                url);
        assertFalse(url.contains("@"));
        assertFalse(url.contains("channel_binding"));
    }

    @Test
    void alreadyValidJdbcUrlIsUnchanged() {
        String url = "jdbc:h2:mem:jfcm;MODE=PostgreSQL";
        assertEquals(url, DataSourceConfig.toJdbcUrl(url));
    }
}
