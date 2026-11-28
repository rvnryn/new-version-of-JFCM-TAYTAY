package com.jfcm.portal.util;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

/** Opens the old website's Postgres using the plain DATABASE_URL format it stores in .env. */
public final class OldDatabase {

    private OldDatabase() {
    }

    public static Connection open(String raw) throws SQLException {
        String url = raw.trim();
        if (url.startsWith("postgres://")) {
            url = "jdbc:postgresql://" + url.substring("postgres://".length());
        } else if (url.startsWith("postgresql://")) {
            url = "jdbc:" + url;
        } else if (!url.startsWith("jdbc:")) {
            url = "jdbc:postgresql://" + url;
        }

        Properties properties = new Properties();
        int schemeEnd = url.indexOf("//") + 2;
        int at = url.lastIndexOf('@');
        if (at > schemeEnd) {
            String credentials = url.substring(schemeEnd, at);
            url = url.substring(0, schemeEnd) + url.substring(at + 1);
            int colon = credentials.indexOf(':');
            if (colon > 0) {
                properties.setProperty("user",
                        URLDecoder.decode(credentials.substring(0, colon), StandardCharsets.UTF_8));
                properties.setProperty("password",
                        URLDecoder.decode(credentials.substring(colon + 1), StandardCharsets.UTF_8));
            } else {
                properties.setProperty("user", URLDecoder.decode(credentials, StandardCharsets.UTF_8));
            }
        }
        return DriverManager.getConnection(url, properties);
    }
}
