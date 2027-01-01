
package com.kydaotranhhung.backend.service;

import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.UserRepository;

@Service
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthSecurityService authSecurityService;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AuthSecurityService authSecurityService) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authSecurityService = authSecurityService;
    }

    // ========================================================
    // 1. ĐĂNG KÝ TÀI KHOẢN
    // ========================================================

    public User register(
            String username,
            String email,
            String rawPassword,
            String displayName) {

        // Kiểm tra dữ liệu đầu vào
        if (username == null || username.trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "Username không được để trống");
        }

        if (email == null || email.trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "Email không được để trống");
        }

        if (rawPassword == null || rawPassword.isBlank()) {
            throw new IllegalArgumentException(
                    "Mật khẩu không được để trống");
        }

        if (rawPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException(
                    "Mật khẩu vượt quá giới hạn hỗ trợ của BCrypt");
        }

        if (displayName == null || displayName.trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "Tên hiển thị không được để trống");
        }

        String normalizedUsername = username.trim();
        String normalizedEmail =
                email.trim().toLowerCase(Locale.ROOT);

        String normalizedDisplayName = displayName.trim();

        // Kiểm tra độ dài theo cấu trúc bảng users & quy tắc Jira BAN-4
        if (normalizedUsername.length() < 3 || normalizedUsername.length() > 50) {
            throw new IllegalArgumentException(
                    "Username phải có từ 3 đến 50 ký tự");
        }

        if (!normalizedUsername.matches("^[a-zA-Z0-9_]+$")) {
            throw new IllegalArgumentException(
                    "Username chỉ được chứa chữ cái, chữ số và dấu gạch dưới (_)");
        }

        validatePasswordStrength(rawPassword);

        if (normalizedEmail.length() > 254) {
            throw new IllegalArgumentException(
                    "Email tối đa 254 ký tự");
        }

        if (normalizedDisplayName.length() > 80) {
            throw new IllegalArgumentException(
                    "Tên hiển thị tối đa 80 ký tự");
        }

        // Kiểm tra username đã tồn tại
        if (userRepository.existsByUsername(normalizedUsername)) {
            throw new IllegalArgumentException(
                    "Username đã tồn tại");
        }

        // Kiểm tra email đã tồn tại
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException(
                    "Email đã được sử dụng");
        }

        // Tạo người dùng mới ở trạng thái chờ xác thực OTP (BAN-4, BAN-6)
        User user = new User();

        user.setUsername(normalizedUsername);
        user.setEmail(normalizedEmail);

        // Mã hóa mật khẩu trước khi lưu
        user.setPasswordHash(
                passwordEncoder.encode(rawPassword));

        user.setDisplayName(normalizedDisplayName);
        user.setUserRole("USER");
        user.setAccountStatus("PENDING_VERIFICATION");
        user.setEmailVerified(false);

        return userRepository.save(user);
    }

    public User activateAccountByEmail(String email) {
        String normalizedEmail = normalizeEmail(email);
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản với email này"));

        if ("ACTIVE".equalsIgnoreCase(user.getAccountStatus()) && Boolean.TRUE.equals(user.getEmailVerified())) {
            return user;
        }

        user.setEmailVerified(true);
        user.setAccountStatus("ACTIVE");
        return userRepository.save(user);
    }

    public User requirePendingVerificationUser(String email) {
        String normalizedEmail = normalizeEmail(email);
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản với email này"));

        if ("ACTIVE".equalsIgnoreCase(user.getAccountStatus()) && Boolean.TRUE.equals(user.getEmailVerified())) {
            throw new IllegalArgumentException("Tài khoản này đã được xác thực. Vui lòng đăng nhập.");
        }

        return user;
    }

    public User requireActiveUserByEmail(String email) {
        String normalizedEmail = normalizeEmail(email);
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản với email này"));

        if ("PENDING_VERIFICATION".equalsIgnoreCase(user.getAccountStatus())) {
            throw new IllegalArgumentException("Tài khoản chưa xác thực OTP đăng ký.");
        }
        if (!"ACTIVE".equalsIgnoreCase(user.getAccountStatus())) {
            throw new IllegalArgumentException("Tài khoản hiện không hoạt động");
        }
        return user;
    }

    public void resetPasswordByEmail(String email, String newPassword) {
        User user = requireActiveUserByEmail(email);
        validatePasswordStrength(newPassword);

        if (passwordEncoder.matches(newPassword, user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu mới không được trùng với mật khẩu cũ");
        }

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        authSecurityService.clearLoginFailures(user.getUsername(), user.getEmail());
    }

    private void validatePasswordStrength(String rawPassword) {
        if (rawPassword == null || rawPassword.length() < 8 || rawPassword.length() > 64) {
            throw new IllegalArgumentException("Mật khẩu phải có từ 8 đến 64 ký tự");
        }
        boolean hasUpper = rawPassword.chars().anyMatch(Character::isUpperCase);
        boolean hasLower = rawPassword.chars().anyMatch(Character::isLowerCase);
        boolean hasDigit = rawPassword.chars().anyMatch(Character::isDigit);
        if (!hasUpper || !hasLower || !hasDigit) {
            throw new IllegalArgumentException(
                    "Mật khẩu phải gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số"
            );
        }
    }

    private String normalizeEmail(String email) {
        if (email == null || email.trim().isEmpty()) {
            throw new IllegalArgumentException("Email không được để trống");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    // ========================================================
    // 2. ĐĂNG NHẬP BẰNG USERNAME HOẶC EMAIL
    // ========================================================

    public User login(
            String usernameOrEmail,
            String rawPassword) {

        if (usernameOrEmail == null
                || usernameOrEmail.isBlank()) {

            throw new IllegalArgumentException(
                    "Vui lòng nhập username hoặc email");
        }

        if (rawPassword == null || rawPassword.isBlank()) {
            throw new IllegalArgumentException(
                    "Vui lòng nhập mật khẩu");
        }

        if (rawPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException(
                    "Mật khẩu vượt quá giới hạn hỗ trợ của BCrypt");
        }

        String identifier = usernameOrEmail.trim();

        // Kiểm tra khóa 15 phút sau 5 lần sai liên tiếp (BAN-5, BAN-11)
        authSecurityService.checkLoginLocked(identifier);

        // Tìm người dùng
        User user;

        if (identifier.contains("@")) {

            user = userRepository.findByEmail(
                    identifier.toLowerCase(Locale.ROOT))
                    .orElse(null);

        } else {

            user = userRepository.findByUsername(identifier)
                    .orElse(null);
        }

        if (user == null) {
            String err = authSecurityService.recordLoginFailure(identifier);
            throw new IllegalArgumentException(err);
        }

        // Kiểm tra khóa theo cả username & email của tài khoản
        authSecurityService.checkLoginLocked(user.getUsername());
        authSecurityService.checkLoginLocked(user.getEmail());

        // Kiểm tra trạng thái tài khoản
        if ("PENDING_VERIFICATION".equalsIgnoreCase(user.getAccountStatus())) {
            throw new IllegalArgumentException(
                    "Tài khoản chưa xác thực mã OTP email. Vui lòng xác thực OTP trước khi đăng nhập.");
        }

        if (!"ACTIVE".equalsIgnoreCase(
                user.getAccountStatus())) {

            throw new IllegalArgumentException(
                    "Tài khoản hiện không hoạt động");
        }

        // Kiểm tra mật khẩu
        if (!passwordEncoder.matches(
                rawPassword,
                user.getPasswordHash())) {

            String err = authSecurityService.recordLoginFailure(user.getUsername());
            authSecurityService.recordLoginFailure(user.getEmail());
            throw new IllegalArgumentException(err);
        }

        // Đăng nhập thành công -> xóa đếm sai & cập nhật thời gian
        authSecurityService.clearLoginFailures(identifier, user.getUsername(), user.getEmail());
        user.setLastLoginAt(LocalDateTime.now());

        return userRepository.save(user);
    }

    // ========================================================
    // 3. TÌM NGƯỜI DÙNG HIỆN TẠI BẰNG USERNAME TỪ JWT
    // ========================================================

    @Transactional(readOnly = true)
    public User findByUsername(String username) {

        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException(
                    "Username không hợp lệ");
        }

        User user = userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy tài khoản"));

        if (!"ACTIVE".equalsIgnoreCase(
                user.getAccountStatus())) {

            throw new IllegalArgumentException(
                    "Tài khoản hiện không hoạt động");
        }

        return user;
    }

    // ========================================================
    // 4. CẬP NHẬT HỒ SƠ CÁ NHÂN
    // ========================================================

    public User updateProfile(
            String username,
            String displayName,
            String avatarUrl) {

        // Xác định người dùng từ JWT
        User user = findByUsername(username);

        // Phải có ít nhất một trường cần cập nhật
        if (displayName == null && avatarUrl == null) {
            throw new IllegalArgumentException(
                    "Bạn chưa cung cấp thông tin cần cập nhật");
        }

        // ----------------------------------------------------
        // Cập nhật tên hiển thị
        // ----------------------------------------------------

        if (displayName != null) {

            String normalizedName = displayName.trim();

            if (normalizedName.isEmpty()) {
                throw new IllegalArgumentException(
                        "Tên hiển thị không được để trống");
            }

            if (normalizedName.length() > 80) {
                throw new IllegalArgumentException(
                        "Tên hiển thị tối đa 80 ký tự");
            }

            user.setDisplayName(normalizedName);
        }

        // ----------------------------------------------------
        // Cập nhật ảnh đại diện
        // ----------------------------------------------------

        if (avatarUrl != null) {

            String normalizedAvatar = avatarUrl.trim();

            // Chuỗi rỗng có nghĩa là xóa avatar hiện tại
            if (normalizedAvatar.isEmpty()) {

                user.setAvatarUrl(null);

            } else {

                if (normalizedAvatar.length() > 500) {
                    throw new IllegalArgumentException(
                            "Đường dẫn avatar tối đa 500 ký tự");
                }

                // Kiểm tra đường dẫn ảnh hợp lệ
                validateAvatarUrl(normalizedAvatar);

                user.setAvatarUrl(normalizedAvatar);
            }
        }

        return userRepository.save(user);
    }

    // ========================================================
    // 5. KIỂM TRA ĐƯỜNG DẪN AVATAR
    // ========================================================

    private void validateAvatarUrl(String avatarUrl) {

        try {
            URI uri = new URI(avatarUrl);

            String scheme = uri.getScheme();

            boolean validScheme =
                    "http".equalsIgnoreCase(scheme)
                    || "https".equalsIgnoreCase(scheme);

            if (!uri.isAbsolute()
                    || !validScheme
                    || uri.getHost() == null
                    || uri.getUserInfo() != null) {

                throw new IllegalArgumentException(
                        "Đường dẫn avatar chỉ hỗ trợ URL HTTP hoặc HTTPS hợp lệ");
            }

        } catch (URISyntaxException exception) {

            throw new IllegalArgumentException(
                    "Đường dẫn avatar không hợp lệ");
        }
    }
}
