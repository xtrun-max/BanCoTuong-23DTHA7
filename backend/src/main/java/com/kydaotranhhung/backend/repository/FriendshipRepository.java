package com.kydaotranhhung.backend.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.kydaotranhhung.backend.entity.Friendship;

public interface FriendshipRepository
        extends JpaRepository<Friendship, Long> {

    // Tìm quan hệ theo cặp ID đã được sắp xếp tăng dần
    Optional<Friendship> findByUserLow_IdAndUserHigh_Id(
            Long userLowId,
            Long userHighId
    );

    // Lấy danh sách bạn bè
    @Query("""
        SELECT f
        FROM Friendship f
        JOIN FETCH f.userLow
        JOIN FETCH f.userHigh
        WHERE f.status = 'ACCEPTED'
          AND (
              f.userLow.id = :userId
              OR f.userHigh.id = :userId
          )
        ORDER BY f.updatedAt DESC
        """)
    List<Friendship> findAcceptedByUserId(
            @Param("userId") Long userId
    );

    // Lấy lời mời kết bạn gửi đến người dùng hiện tại
    @Query("""
        SELECT f
        FROM Friendship f
        JOIN FETCH f.userLow
        JOIN FETCH f.userHigh
        JOIN FETCH f.requestedBy
        WHERE f.status = 'PENDING'
          AND f.requestedBy.id <> :userId
          AND (
              f.userLow.id = :userId
              OR f.userHigh.id = :userId
          )
        ORDER BY f.createdAt DESC
        """)
    List<Friendship> findIncomingRequests(
            @Param("userId") Long userId
    );

    // Lấy lời mời kết bạn do người dùng hiện tại gửi đi
    @Query("""
        SELECT f
        FROM Friendship f
        JOIN FETCH f.userLow
        JOIN FETCH f.userHigh
        JOIN FETCH f.requestedBy
        WHERE f.status = 'PENDING'
          AND f.requestedBy.id = :userId
        ORDER BY f.createdAt DESC
        """)
    List<Friendship> findOutgoingRequests(
            @Param("userId") Long userId
    );

    // Khóa bản ghi khi chấp nhận, từ chối hoặc hủy lời mời
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT f
        FROM Friendship f
        WHERE f.id = :id
        """)
    Optional<Friendship> findByIdForUpdate(
            @Param("id") Long id
    );
}