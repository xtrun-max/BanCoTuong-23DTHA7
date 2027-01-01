package com.kydaotranhhung.backend.scheduler;

import java.time.LocalDateTime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.repository.UserRepository;

/**
 * Cronjob tự động dọn dẹp tài khoản chưa xác thực OTP quá 24 giờ (Jira BAN-7).
 */
@Component
public class UnverifiedUserCleanupScheduler {

    private static final Logger log = LoggerFactory.getLogger(UnverifiedUserCleanupScheduler.class);

    private final UserRepository userRepository;

    public UnverifiedUserCleanupScheduler(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Scheduled(fixedDelay = 900_000, initialDelay = 60_000)
    @Transactional
    public void cleanupExpiredUnverifiedUsers() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(24);
        long deleted = userRepository.deleteByAccountStatusAndEmailVerifiedFalseAndCreatedAtBefore(
                "PENDING_VERIFICATION",
                cutoff
        );
        if (deleted > 0) {
            log.info("[CLEANUP] Đã xóa {} tài khoản chưa xác thực OTP quá 24 giờ.", deleted);
        }
    }
}
