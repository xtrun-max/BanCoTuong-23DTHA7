package com.kydaotranhhung.backend.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.kydaotranhhung.backend.entity.Room;

public interface RoomRepository extends JpaRepository<Room, Long> {

    // Tìm phòng theo mã, đồng thời tải thông tin người tạo
    @Query("""
        SELECT r
        FROM Room r
        JOIN FETCH r.creator
        WHERE r.roomCode = :roomCode
    """)
    Optional<Room> findByRoomCode(
            @Param("roomCode") String roomCode
    );

    // Tìm và khóa phòng để xử lý các yêu cầu đồng thời
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT r
        FROM Room r
        WHERE r.roomCode = :roomCode
    """)
    Optional<Room> findByRoomCodeForUpdate(
            @Param("roomCode") String roomCode
    );

    // Kiểm tra mã phòng đã tồn tại
    boolean existsByRoomCode(String roomCode);

    // Lấy danh sách phòng theo trạng thái
    List<Room> findByRoomStatusOrderByCreatedAtDesc(
            String roomStatus
    );

    // Lấy phòng theo chế độ và trạng thái,
    // đồng thời tải thông tin người tạo
    @Query("""
        SELECT r
        FROM Room r
        JOIN FETCH r.creator
        WHERE r.visibility = :visibility
          AND r.roomStatus = :roomStatus
        ORDER BY r.createdAt DESC
    """)
    List<Room> findByVisibilityAndRoomStatusOrderByCreatedAtDesc(
            @Param("visibility") String visibility,
            @Param("roomStatus") String roomStatus
    );

    // Lấy danh sách phòng do một người tạo
    List<Room> findByCreator_IdOrderByCreatedAtDesc(
            Long creatorId
    );
}