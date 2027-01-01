
package com.kydaotranhhung.backend.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.kydaotranhhung.backend.entity.ChessMatch;

public interface ChessMatchRepository
        extends JpaRepository<ChessMatch, Long> {

        Optional<ChessMatch> findFirstByRoom_IdOrderByIdDesc(Long roomId);

    List<ChessMatch> findByRoom_IdOrderByStartedAtDesc(
            Long roomId
    );

    Optional<ChessMatch> findFirstByRoom_IdAndMatchStatus(
            Long roomId,
            String matchStatus
    );

    boolean existsByRoom_IdAndMatchStatus(
            Long roomId,
            String matchStatus
    );

    // Khóa bản ghi trận đấu trong lúc xử lý nước đi
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT m
        FROM ChessMatch m
        WHERE m.room.id = :roomId
          AND m.matchStatus = 'PLAYING'
    """)
    Optional<ChessMatch> findPlayingMatchForUpdate(
            @Param("roomId") Long roomId
    );

    // Lấy danh sách ID phòng đang có trận đấu diễn ra
    @Query("""
        SELECT m.room.id
        FROM ChessMatch m
        WHERE m.matchStatus = 'PLAYING'
    """)
    List<Long> findPlayingRoomIds();

    // Lấy lịch sử trận đấu của một người chơi (mới nhất trước)
    @Query("""
        SELECT m
        FROM ChessMatch m
        JOIN FETCH m.room
        JOIN FETCH m.redUser
        JOIN FETCH m.blackUser
        LEFT JOIN FETCH m.winnerUser
        WHERE m.redUser.id = :userId
           OR m.blackUser.id = :userId
        ORDER BY m.startedAt DESC
    """)
    List<ChessMatch> findHistoryByUserId(
            @Param("userId") Long userId,
            org.springframework.data.domain.Pageable pageable
    );

    // Lấy chi tiết một trận đấu kèm thông tin người chơi và phòng
    @Query("""
        SELECT m
        FROM ChessMatch m
        JOIN FETCH m.room
        JOIN FETCH m.redUser
        JOIN FETCH m.blackUser
        LEFT JOIN FETCH m.winnerUser
        WHERE m.id = :matchId
    """)
    Optional<ChessMatch> findByIdWithDetails(
            @Param("matchId") Long matchId
    );

    // Tìm trận đấu đang diễn ra của một người chơi (nếu có)
    @Query("""
        SELECT m
        FROM ChessMatch m
        JOIN FETCH m.room
        WHERE m.matchStatus = 'PLAYING'
          AND (m.redUser.id = :userId OR m.blackUser.id = :userId)
    """)
    List<ChessMatch> findPlayingMatchesByUserId(
            @Param("userId") Long userId
    );
}
