
package com.kydaotranhhung.backend.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "rooms")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(
        name = "room_code",
        nullable = false,
        unique = true,
        length = 20
    )
    private String roomCode;

    @Column(
        name = "room_name",
        nullable = false,
        length = 100
    )
    private String roomName;

    // Một phòng có một người tạo
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
        name = "creator_id",
        nullable = false
    )
    private User creator;

    @Column(
        name = "visibility",
        nullable = false,
        length = 20
    )
    private String visibility = "PUBLIC";

    @Column(name = "password_hash", length = 100)
    private String passwordHash;

    @Column(
        name = "room_status",
        nullable = false,
        length = 20
    )
    private String roomStatus = "WAITING";

    @Column(name = "max_players", nullable = false)
    private Byte maxPlayers = 2;

    @Column(name = "time_limit_seconds", nullable = false)
    private Integer timeLimitSeconds = 600;

    @Column(name = "increment_seconds", nullable = false)
    private Integer incrementSeconds = 0;

    @Column(
        name = "created_at",
        nullable = false,
        updatable = false
    )
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public Room() {
    }

    // Thiết lập giá trị mặc định trước khi thêm phòng
    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();

        if (visibility == null) {
            visibility = "PUBLIC";
        }

        if (roomStatus == null) {
            roomStatus = "WAITING";
        }

        if (maxPlayers == null) {
            maxPlayers = 2;
        }

        if (timeLimitSeconds == null) {
            timeLimitSeconds = 600;
        }

        if (incrementSeconds == null) {
            incrementSeconds = 0;
        }

        if (createdAt == null) {
            createdAt = now;
        }

        if (updatedAt == null) {
            updatedAt = now;
        }
    }

    // Cập nhật thời gian khi thông tin phòng thay đổi
    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    // Getters và Setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getRoomCode() {
        return roomCode;
    }

    public void setRoomCode(String roomCode) {
        this.roomCode = roomCode;
    }

    public String getRoomName() {
        return roomName;
    }

    public void setRoomName(String roomName) {
        this.roomName = roomName;
    }

    public User getCreator() {
        return creator;
    }

    public void setCreator(User creator) {
        this.creator = creator;
    }

    public String getVisibility() {
        return visibility;
    }

    public void setVisibility(String visibility) {
        this.visibility = visibility;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getRoomStatus() {
        return roomStatus;
    }

    public void setRoomStatus(String roomStatus) {
        this.roomStatus = roomStatus;
    }

    public Byte getMaxPlayers() {
        return maxPlayers;
    }

    public void setMaxPlayers(Byte maxPlayers) {
        this.maxPlayers = maxPlayers;
    }

    public Integer getTimeLimitSeconds() {
        return timeLimitSeconds;
    }

    public void setTimeLimitSeconds(Integer timeLimitSeconds) {
        this.timeLimitSeconds = timeLimitSeconds;
    }

    public Integer getIncrementSeconds() {
        return incrementSeconds;
    }

    public void setIncrementSeconds(Integer incrementSeconds) {
        this.incrementSeconds = incrementSeconds;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
