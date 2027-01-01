
package com.kydaotranhhung.backend.service;

import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.stereotype.Service;

import com.kydaotranhhung.backend.entity.User;

@Service
public class JwtService {

    private final JwtEncoder jwtEncoder;
    private final long expirationSeconds;

    public JwtService(
            JwtEncoder jwtEncoder,
            @Value("${app.jwt.expiration-seconds}") long expirationSeconds) {

        this.jwtEncoder = jwtEncoder;
        this.expirationSeconds = expirationSeconds;
    }

    // Tạo Access Token cho người dùng
    public String generateAccessToken(User user) {

        Instant now = Instant.now();

        // Dữ liệu được lưu bên trong JWT
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer("ky-dao-tranh-hung")
            .issuedAt(now)
            .expiresAt(now.plusSeconds(expirationSeconds))
            .subject(user.getUsername())
            .claim("userId", user.getId())
            .claim("role", user.getUserRole())
            .claim("displayName", user.getDisplayName())
            .build();

        // Xác định thuật toán ký HS256
        JwsHeader header = JwsHeader
            .with(MacAlgorithm.HS256)
            .build();

        // Ký và trả về chuỗi JWT
        return jwtEncoder.encode(
            JwtEncoderParameters.from(header, claims)
        ).getTokenValue();
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }
}
