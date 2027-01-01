package com.kydaotranhhung.backend.service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Quản lý bảo mật xác thực theo yêu cầu Jira (BAN-4..BAN-13):
 * - OTP 6 số cho đăng ký & quên mật khẩu (hiệu lực 5 phút, tối đa 5 lần nhập sai, cooldown gửi lại 60 giây).
 * - Giới hạn tối đa 5 yêu cầu quên mật khẩu / giờ / email.
 * - Reset token một lần hiệu lực 10 phút sau khi xác thực OTP quên mật khẩu.
 * - Khóa đăng nhập 15 phút sau 5 lần nhập sai mật khẩu liên tiếp.
 */
@Service
public class AuthSecurityService {

    private static final Logger log = LoggerFactory.getLogger(AuthSecurityService.class);

    public static final long OTP_TTL_SECONDS = 300L;             // 5 phút
    public static final long RESEND_COOLDOWN_SECONDS = 60L;      // 60 giây
    public static final int MAX_OTP_ATTEMPTS = 5;                // 5 lần nhập sai
    public static final int MAX_FORGOT_PER_HOUR = 5;             // 5 lần / giờ / email
    public static final long RESET_TOKEN_TTL_SECONDS = 600L;     // 10 phút
    public static final int MAX_LOGIN_FAILS = 5;                 // 5 lần sai liên tiếp
    public static final long LOGIN_LOCK_SECONDS = 900L;          // Khóa 15 phút

    private final SecureRandom secureRandom = new SecureRandom();

    private final Map<String, OtpRecord> otpStore = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> forgotRateLimits = new ConcurrentHashMap<>();
    private final Map<String, ResetTokenRecord> resetTokenStore = new ConcurrentHashMap<>();
    private final Map<String, LoginAttemptRecord> loginAttempts = new ConcurrentHashMap<>();

    public record OtpIssuedResult(
            String otp,
            long expiresInSeconds,
            long resendCooldownSeconds
    ) {}

    private static final class OtpRecord {
        final String code;
        final Instant expiresAt;
        final Instant resendAvailableAt;
        int wrongAttempts;

        OtpRecord(String code, Instant now) {
            this.code = code;
            this.expiresAt = now.plusSeconds(OTP_TTL_SECONDS);
            this.resendAvailableAt = now.plusSeconds(RESEND_COOLDOWN_SECONDS);
            this.wrongAttempts = 0;
        }
    }

    private record ResetTokenRecord(
            String token,
            Instant expiresAt
    ) {}

    private static final class LoginAttemptRecord {
        int failedCount;
        Instant lockedUntil;
    }

    // ========================================================
    // 1. OTP ĐĂNG KÝ & QUÊN MẬT KHẨU
    // ========================================================

    public OtpIssuedResult issueOtp(String purpose, String email, boolean checkCooldown) {
        String key = otpKey(purpose, email);
        Instant now = Instant.now();

        if ("FORGOT".equalsIgnoreCase(purpose)) {
            enforceForgotHourlyLimit(email, now);
        }

        OtpRecord existing = otpStore.get(key);
        if (checkCooldown && existing != null && now.isBefore(existing.resendAvailableAt)) {
            long waitSeconds = Math.max(1L, Duration.between(now, existing.resendAvailableAt).getSeconds());
            throw new IllegalArgumentException(
                    "Vui lòng chờ " + waitSeconds + " giây trước khi gửi lại mã OTP."
            );
        }

        String code = String.format("%06d", secureRandom.nextInt(1_000_000));
        otpStore.put(key, new OtpRecord(code, now));

        log.info("[AUTH OTP][{}] Email: {} -> OTP: {} (hiệu lực 5 phút)", purpose, email, code);
        return new OtpIssuedResult(code, OTP_TTL_SECONDS, RESEND_COOLDOWN_SECONDS);
    }

    public void verifyOtp(String purpose, String email, String inputOtp) {
        if (inputOtp == null || !inputOtp.trim().matches("\\d{6}")) {
            throw new IllegalArgumentException("Mã OTP phải gồm đúng 6 chữ số.");
        }

        String key = otpKey(purpose, email);
        OtpRecord record = otpStore.get(key);
        if (record == null) {
            throw new IllegalArgumentException("Mã OTP không tồn tại hoặc đã được sử dụng. Vui lòng gửi lại mã mới.");
        }

        Instant now = Instant.now();
        if (now.isAfter(record.expiresAt)) {
            otpStore.remove(key);
            throw new IllegalArgumentException("Mã OTP đã hết hạn (quá 5 phút). Vui lòng yêu cầu mã mới.");
        }

        if (record.wrongAttempts >= MAX_OTP_ATTEMPTS) {
            otpStore.remove(key);
            throw new IllegalArgumentException("Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã OTP mới.");
        }

        if (!record.code.equals(inputOtp.trim())) {
            record.wrongAttempts++;
            int remaining = MAX_OTP_ATTEMPTS - record.wrongAttempts;
            if (remaining <= 0) {
                otpStore.remove(key);
                throw new IllegalArgumentException("Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã OTP mới.");
            }
            throw new IllegalArgumentException(
                    "Mã OTP không chính xác. Còn " + remaining + " lần thử."
            );
        }

        otpStore.remove(key);
    }

    // ========================================================
    // 2. RESET TOKEN CHO QUÊN MẬT KHẨU (10 PHÚT)
    // ========================================================

    public String issueResetToken(String email) {
        String normalized = normalize(email);
        String token = UUID.randomUUID().toString();
        resetTokenStore.put(normalized, new ResetTokenRecord(token, Instant.now().plusSeconds(RESET_TOKEN_TTL_SECONDS)));
        return token;
    }

    public void validateAndConsumeResetToken(String email, String token) {
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("Phiên đặt lại mật khẩu không hợp lệ.");
        }
        String normalized = normalize(email);
        ResetTokenRecord record = resetTokenStore.get(normalized);
        if (record == null || !record.token().equals(token.trim())) {
            throw new IllegalArgumentException("Mã xác thực đặt lại mật khẩu không hợp lệ hoặc đã được sử dụng.");
        }
        if (Instant.now().isAfter(record.expiresAt())) {
            resetTokenStore.remove(normalized);
            throw new IllegalArgumentException("Phiên đặt lại mật khẩu đã hết hạn (quá 10 phút). Vui lòng xác thực OTP lại.");
        }
        resetTokenStore.remove(normalized);
    }

    // ========================================================
    // 3. KHÓA ĐĂNG NHẬP 15 PHÚT SAU 5 LẦN SAI LIÊN TIẾP
    // ========================================================

    public void checkLoginLocked(String identifier) {
        String key = normalize(identifier);
        LoginAttemptRecord record = loginAttempts.get(key);
        if (record == null || record.lockedUntil == null) {
            return;
        }
        Instant now = Instant.now();
        if (now.isBefore(record.lockedUntil)) {
            long secondsLeft = Math.max(1L, Duration.between(now, record.lockedUntil).getSeconds());
            long mins = secondsLeft / 60;
            long secs = secondsLeft % 60;
            throw new IllegalArgumentException(
                    String.format(
                            "Tài khoản tạm bị khóa do nhập sai mật khẩu 5 lần liên tiếp. Vui lòng thử lại sau %d phút %02d giây.",
                            mins, secs
                    )
            );
        }
        // Đã hết thời gian khóa -> reset
        loginAttempts.remove(key);
    }

    public String recordLoginFailure(String identifier) {
        String key = normalize(identifier);
        LoginAttemptRecord record = loginAttempts.computeIfAbsent(key, k -> new LoginAttemptRecord());
        record.failedCount++;
        if (record.failedCount >= MAX_LOGIN_FAILS) {
            record.lockedUntil = Instant.now().plusSeconds(LOGIN_LOCK_SECONDS);
            return "Bạn đã nhập sai mật khẩu 5 lần liên tiếp. Tài khoản bị tạm khóa trong 15 phút.";
        }
        int remaining = MAX_LOGIN_FAILS - record.failedCount;
        return "Thông tin đăng nhập không chính xác. Còn " + remaining + " lần thử trước khi bị khóa 15 phút.";
    }

    public void clearLoginFailures(String... identifiers) {
        for (String id : identifiers) {
            if (id != null && !id.isBlank()) {
                loginAttempts.remove(normalize(id));
            }
        }
    }

    private void enforceForgotHourlyLimit(String email, Instant now) {
        String key = normalize(email);
        Deque<Instant> timestamps = forgotRateLimits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            Instant oneHourAgo = now.minusSeconds(3600);
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(oneHourAgo)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= MAX_FORGOT_PER_HOUR) {
                throw new IllegalArgumentException(
                        "Email này đã yêu cầu quên mật khẩu quá 5 lần trong 1 giờ. Vui lòng thử lại sau."
                );
            }
            timestamps.addLast(now);
        }
    }

    private String otpKey(String purpose, String email) {
        return purpose.toUpperCase(Locale.ROOT) + ":" + normalize(email);
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }
}
