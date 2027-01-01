
package com.kydaotranhhung.backend.config;

import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.UserRepository;

@Configuration
public class JwtConfig {

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    // Tạo khóa bí mật dùng chung cho việc ký và xác minh JWT
    @Bean
    public SecretKey jwtSecretKey() {
        byte[] keyBytes;

        try {
            keyBytes = Base64.getDecoder().decode(jwtSecret);
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException(
                "JWT_SECRET không phải chuỗi Base64 hợp lệ"
            );
        }

        if (keyBytes.length < 32) {
            throw new IllegalStateException(
                "JWT_SECRET phải có ít nhất 32 byte"
            );
        }

        return new SecretKeySpec(keyBytes, "HmacSHA256");
    }

    // Dùng để tạo và ký JWT
    @Bean
    public JwtEncoder jwtEncoder(SecretKey jwtSecretKey) {
        return NimbusJwtEncoder
            .withSecretKey(jwtSecretKey)
            .algorithm(MacAlgorithm.HS256)
            .build();
    }

    // Xác minh JWT và kiểm tra trạng thái tài khoản
    @Bean
    public JwtDecoder jwtDecoder(
            SecretKey jwtSecretKey,
            UserRepository userRepository) {

        // Bộ giải mã JWT gốc: kiểm tra chữ ký và thời hạn
        JwtDecoder signatureDecoder = NimbusJwtDecoder
            .withSecretKey(jwtSecretKey)
            .macAlgorithm(MacAlgorithm.HS256)
            .build();

        // Bọc bộ giải mã để kiểm tra tài khoản trong database
        return token -> {

            Jwt jwt = signatureDecoder.decode(token);

            // Kiểm tra username trong JWT
            String username = jwt.getSubject();

            if (username == null || username.isBlank()) {
                throw new BadJwtException(
                    "JWT không có username hợp lệ"
                );
            }

            // Tìm tài khoản trong database
            User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BadJwtException(
                    "Tài khoản không tồn tại"
                ));

            // Kiểm tra trạng thái tài khoản
            if (!"ACTIVE".equalsIgnoreCase(
                    user.getAccountStatus())) {

                throw new BadJwtException(
                    "Tài khoản hiện không hoạt động"
                );
            }

            // Kiểm tra userId trong JWT phải khớp database
            Object rawUserId = jwt.getClaims().get("userId");

            if (!(rawUserId instanceof Number number) ||
                    !user.getId().equals(number.longValue())) {

                throw new BadJwtException(
                    "Thông tin người dùng trong JWT không hợp lệ"
                );
            }

            return jwt;
        };
    }
}
