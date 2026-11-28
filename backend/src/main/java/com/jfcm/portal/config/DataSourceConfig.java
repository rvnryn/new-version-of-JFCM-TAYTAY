package com.jfcm.portal.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.util.StringUtils;

import javax.sql.DataSource;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Neon connection strings are "postgresql://user:password@host/db", but pgjdbc
 * needs "jdbc:postgresql://host/db" with user/password supplied separately.
 * This bean converts either form so .env can contain Neon's URL verbatim.
 */
@Configuration
public class DataSourceConfig {

    private static final Pattern USER_INFO = Pattern.compile("^[a-zA-Z]+://([^/@]+)@");

    @Bean
    @Primary
    public DataSource dataSource(
            @Value("${DATABASE_URL:}") String databaseUrl,
            @Value("${spring.datasource.url:}") String fallbackUrl,
            @Value("${spring.datasource.username:}") String configuredUsername,
            @Value("${spring.datasource.password:}") String configuredPassword,
            @Value("${spring.datasource.hikari.maximum-pool-size:10}") int maxPoolSize) {

        String source = StringUtils.hasText(databaseUrl) ? databaseUrl : fallbackUrl;
        Credentials credentials = extractCredentials(source);
        String url = toJdbcUrl(source);

        HikariConfig config = new HikariConfig();
        config.setPoolName("jfcmNeonPool");
        config.setJdbcUrl(url);
        config.setMaximumPoolSize(maxPoolSize);
        config.setMinimumIdle(1);
        config.setConnectionTimeout(30_000);

        config.setUsername(StringUtils.hasText(credentials.username())
                ? credentials.username()
                : configuredUsername);
        config.setPassword(StringUtils.hasText(credentials.password())
                ? credentials.password()
                : configuredPassword);

        return new HikariDataSource(config);
    }

    static String toJdbcUrl(String raw) {
        if (!StringUtils.hasText(raw)) {
            return "jdbc:postgresql://localhost:5432/jfcm";
        }

        String url = raw.trim();
        if (url.startsWith("jdbc:")) {
            return url;
        }
        if (url.startsWith("postgres://")) {
            url = "postgresql://" + url.substring("postgres://".length());
        }
        if (!url.startsWith("postgresql://")) {
            return url; // Hikari will report a clear error for unsupported URLs.
        }

        // pgjdbc does not accept user:password@host in the URL authority.
        String authorityAndPath = url.substring("postgresql://".length());
        int at = authorityAndPath.indexOf('@');
        if (at >= 0) {
            authorityAndPath = authorityAndPath.substring(at + 1);
        }
        url = "jdbc:postgresql://" + authorityAndPath;

        // pgjdbc has no channel_binding property (libpq-only).
        url = stripParameter(url, "channel_binding");

        // Neon's pooled host uses PgBouncer in transaction mode; disable
        // server-side prepared statements to avoid "statement exists" errors.
        if (url.contains("-pooler") && !url.contains("prepareThreshold")) {
            url += (url.contains("?") ? "&" : "?") + "prepareThreshold=0";
        }
        return url;
    }

    private static String stripParameter(String url, String name) {
        int question = url.indexOf('?');
        if (question < 0) {
            return url;
        }
        String base = url.substring(0, question);
        String query = url.substring(question + 1);
        String remaining = Arrays.stream(query.split("&"))
                .filter(parameter -> !parameter.startsWith(name + "="))
                .collect(Collectors.joining("&"));
        return remaining.isEmpty() ? base : base + "?" + remaining;
    }

    private Credentials extractCredentials(String source) {
        Matcher matcher = USER_INFO.matcher(source == null ? "" : source.trim());
        if (!matcher.find()) {
            return new Credentials(null, null);
        }
        String userInfo = matcher.group(1);
        int separator = userInfo.indexOf(':');
        String user = separator < 0 ? userInfo : userInfo.substring(0, separator);
        String password = separator < 0 ? null : userInfo.substring(separator + 1);
        return new Credentials(decode(user), decode(password));
    }

    private String decode(String value) {
        if (value == null) {
            return null;
        }
        try {
            return URLDecoder.decode(value, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException exception) {
            return value;
        }
    }

    private record Credentials(String username, String password) {
    }
}
