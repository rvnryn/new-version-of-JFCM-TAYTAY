package com.jfcm.portal.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;

@Entity
@Table(name = "material_files", uniqueConstraints = {
        @UniqueConstraint(name = "uk_material_file", columnNames = {"library", "file_id"})
})
public class MaterialFile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "file_id", nullable = false)
    private String fileId;

    /** teaching, sow1 or sow2 */
    @Column(nullable = false)
    private String library;

    @Column(nullable = false)
    private String name;

    private String mimeType;

    private Long size;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "web_view_link", columnDefinition = "TEXT")
    private String webViewLink;

    /** Google account that owns the actual Drive file (legacy rows are left blank). */
    @Column(name = "drive_account")
    private String driveAccount;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    /** active or archived — archived items stay in Drive but are hidden from libraries. */
    @Column(nullable = false, columnDefinition = "varchar(255) default 'active'")
    private String status = "active";

    public MaterialFile() {
    }

    public Long getId() {
        return id;
    }

    public String getFileId() {
        return fileId;
    }

    public void setFileId(String fileId) {
        this.fileId = fileId;
    }

    public String getLibrary() {
        return library;
    }

    public void setLibrary(String library) {
        this.library = library;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getMimeType() {
        return mimeType;
    }

    public void setMimeType(String mimeType) {
        this.mimeType = mimeType;
    }

    public Long getSize() {
        return size;
    }

    public void setSize(Long size) {
        this.size = size;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getWebViewLink() {
        return webViewLink;
    }

    public void setWebViewLink(String webViewLink) {
        this.webViewLink = webViewLink;
    }

    public String getDriveAccount() {
        return driveAccount;
    }

    public void setDriveAccount(String driveAccount) {
        this.driveAccount = driveAccount;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
