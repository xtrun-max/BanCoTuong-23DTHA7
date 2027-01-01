package com.kydaotranhhung.backend.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.kydaotranhhung.backend.entity.User;

public interface UserRepository extends JpaRepository<User, Long> {

    // Tìm người dùng theo username
    Optional<User> findByUsername(String username);

    // Tìm người dùng theo email
    Optional<User> findByEmail(String email);

    // Kiểm tra username đã tồn tại chưa
    boolean existsByUsername(String username);

    // Kiểm tra email đã tồn tại chưa
    boolean existsByEmail(String email);

    // Tìm kiếm người chơi đang hoạt động theo username hoặc displayName
    // Không trả về tài khoản đang đăng nhập
    @Query("""
        SELECT u
        FROM User u
        WHERE u.id <> :currentUserId
          AND UPPER(u.accountStatus) = 'ACTIVE'
          AND (
              LOWER(u.username) LIKE LOWER(CONCAT('%', :keyword, '%'))
              OR LOWER(COALESCE(u.displayName, ''))
                    LIKE LOWER(CONCAT('%', :keyword, '%'))
          )
        ORDER BY u.username ASC
        """)
    List<User> searchActiveUsers(
            @Param("currentUserId") Long currentUserId,
            @Param("keyword") String keyword,
            Pageable pageable
    );

    // Bảng xếp hạng người chơi theo điểm ELO giảm dần
    @Query("""
        SELECT u
        FROM User u
        WHERE UPPER(u.accountStatus) = 'ACTIVE'
        ORDER BY u.eloRating DESC, u.wins DESC, u.gamesPlayed DESC, u.id ASC
        """)
    List<User> findLeaderboard(Pageable pageable);

    // Xóa tài khoản chưa xác thực OTP quá 24 giờ (BAN-7)
    long deleteByAccountStatusAndEmailVerifiedFalseAndCreatedAtBefore(
            String accountStatus,
            LocalDateTime cutoff
    );
}