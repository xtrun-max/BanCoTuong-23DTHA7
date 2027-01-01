package com.kydaotranhhung.backend.controller;

import java.util.LinkedHashMap;
import java.util.Map;

import com.kydaotranhhung.backend.dto.AuthResponse;
import com.kydaotranhhung.backend.dto.LoginRequest;
import com.kydaotranhhung.backend.dto.RegisterRequest;
import com.kydaotranhhung.backend.dto.UserResponse;

import com.kydaotranhhung.backend.entity.User;

import com.kydaotranhhung.backend.service.AuthSecurityService;
import com.kydaotranhhung.backend.service.JwtService;
import com.kydaotranhhung.backend.service.UserService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;
    private final JwtService jwtService;
    private final AuthSecurityService authSecurityService;

    public AuthController(
            UserService userService,
            JwtService jwtService,
            AuthSecurityService authSecurityService) {

        this.userService = userService;
        this.jwtService = jwtService;
        this.authSecurityService = authSecurityService;
    }

    // 1. Đăng ký tài khoản + gửi OTP 6 số xác thực email (BAN-4, BAN-6)
    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(
            @Valid @RequestBody RegisterRequest request) {

        User user = userService.register(
            request.username(),
            request.email(),
            request.password(),
            request.displayName()
        );

        AuthSecurityService.OtpIssuedResult otpResult =
                authSecurityService.issueOtp("REGISTER", user.getEmail(), false);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Đăng ký thành công! Vui lòng nhập mã OTP 6 số để kích hoạt tài khoản.");
        body.put("requiresOtp", true);
        body.put("email", user.getEmail());
        body.put("otpExpiresInSeconds", otpResult.expiresInSeconds());
        body.put("resendCooldownSeconds", otpResult.resendCooldownSeconds());
        body.put("devOtp", otpResult.otp());
        body.put("user", UserResponse.from(user));

        return ResponseEntity
            .status(HttpStatus.CREATED)
            .body(body);
    }

    // 2. Xác thực OTP đăng ký tài khoản (BAN-6)
    @PostMapping("/verify-register-otp")
    public ResponseEntity<Map<String, Object>> verifyRegisterOtp(
            @RequestBody Map<String, String> request) {

        String email = request.get("email");
        String otp = request.get("otp");

        userService.requirePendingVerificationUser(email);
        authSecurityService.verifyOtp("REGISTER", email, otp);
        User activated = userService.activateAccountByEmail(email);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Xác thực OTP thành công! Tài khoản của bạn đã được kích hoạt.");
        body.put("user", UserResponse.from(activated));
        return ResponseEntity.ok(body);
    }

    // 3. Gửi lại OTP đăng ký (cooldown 60 giây) (BAN-6)
    @PostMapping("/resend-register-otp")
    public ResponseEntity<Map<String, Object>> resendRegisterOtp(
            @RequestBody Map<String, String> request) {

        String email = request.get("email");
        User pending = userService.requirePendingVerificationUser(email);
        AuthSecurityService.OtpIssuedResult otpResult =
                authSecurityService.issueOtp("REGISTER", pending.getEmail(), true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Đã gửi lại mã OTP mới (hiệu lực 5 phút).");
        body.put("email", pending.getEmail());
        body.put("otpExpiresInSeconds", otpResult.expiresInSeconds());
        body.put("resendCooldownSeconds", otpResult.resendCooldownSeconds());
        body.put("devOtp", otpResult.otp());
        return ResponseEntity.ok(body);
    }

    // 4. Đăng nhập và cấp JWT (khóa 15 phút sau 5 lần sai) (BAN-5, BAN-11)
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request) {

        User user = userService.login(
            request.usernameOrEmail(),
            request.password()
        );

        String accessToken =
            jwtService.generateAccessToken(user);

        AuthResponse response = new AuthResponse(
            accessToken,
            "Bearer",
            jwtService.getExpirationSeconds(),
            UserResponse.from(user)
        );

        return ResponseEntity.ok(response);
    }

    // 5. Quên mật khẩu - Bước 1: Gửi OTP 6 số (tối đa 5 lần/giờ/email) (BAN-5, BAN-12)
    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, Object>> forgotPassword(
            @RequestBody Map<String, String> request) {

        String email = request.get("email");
        User user = userService.requireActiveUserByEmail(email);
        AuthSecurityService.OtpIssuedResult otpResult =
                authSecurityService.issueOtp("FORGOT", user.getEmail(), true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Đã gửi mã OTP đặt lại mật khẩu (hiệu lực 5 phút).");
        body.put("email", user.getEmail());
        body.put("otpExpiresInSeconds", otpResult.expiresInSeconds());
        body.put("resendCooldownSeconds", otpResult.resendCooldownSeconds());
        body.put("devOtp", otpResult.otp());
        return ResponseEntity.ok(body);
    }

    // 6. Quên mật khẩu - Bước 2: Xác thực OTP -> cấp resetToken 10 phút (BAN-12)
    @PostMapping("/verify-forgot-otp")
    public ResponseEntity<Map<String, Object>> verifyForgotOtp(
            @RequestBody Map<String, String> request) {

        String email = request.get("email");
        String otp = request.get("otp");

        User user = userService.requireActiveUserByEmail(email);
        authSecurityService.verifyOtp("FORGOT", user.getEmail(), otp);
        String resetToken = authSecurityService.issueResetToken(user.getEmail());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Xác thực OTP thành công. Vui lòng nhập mật khẩu mới.");
        body.put("resetToken", resetToken);
        body.put("expiresInSeconds", AuthSecurityService.RESET_TOKEN_TTL_SECONDS);
        return ResponseEntity.ok(body);
    }

    // 7. Quên mật khẩu - Bước 3: Đặt mật khẩu mới (khác mật khẩu cũ) (BAN-12)
    @PostMapping("/reset-password")
    public ResponseEntity<Map<String, Object>> resetPassword(
            @RequestBody Map<String, String> request) {

        String email = request.get("email");
        String resetToken = request.get("resetToken");
        String newPassword = request.get("newPassword");

        User user = userService.requireActiveUserByEmail(email);
        authSecurityService.validateAndConsumeResetToken(user.getEmail(), resetToken);
        userService.resetPasswordByEmail(user.getEmail(), newPassword);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.");
        return ResponseEntity.ok(body);
    }

    // 8. Lấy thông tin người dùng hiện tại bằng JWT
    @GetMapping("/me")
    public ResponseEntity<UserResponse> getCurrentUser(
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(
            jwt.getSubject()
        );

        return ResponseEntity.ok(
            UserResponse.from(user)
        );
    }
}
