
package com.kydaotranhhung.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;

import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

    // Chuyển claim role trong JWT thành quyền của Spring Security
    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {

        JwtGrantedAuthoritiesConverter authoritiesConverter =
            new JwtGrantedAuthoritiesConverter();

        authoritiesConverter.setAuthoritiesClaimName("role");
        authoritiesConverter.setAuthorityPrefix("ROLE_");

        JwtAuthenticationConverter converter =
            new JwtAuthenticationConverter();

        converter.setJwtGrantedAuthoritiesConverter(authoritiesConverter);

        return converter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtAuthenticationConverter jwtAuthenticationConverter)
            throws Exception {

        http
            // Không sử dụng CSRF cho API stateless dùng Bearer Token
            .csrf(AbstractHttpConfigurer::disable)

            // Sử dụng cấu hình CORS đã tạo ở WebConfig
            .cors(Customizer.withDefaults())

            // Không lưu phiên đăng nhập phía máy chủ
            .sessionManagement(session ->
                session.sessionCreationPolicy(
                    SessionCreationPolicy.STATELESS
                )
            )

            // Quy định quyền truy cập API
            .authorizeHttpRequests(auth -> auth

                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                // Các API công khai
                .requestMatchers(
                    "/api/auth/register",
                    "/api/auth/verify-register-otp",
                    "/api/auth/resend-register-otp",
                    "/api/auth/login",
                    "/api/auth/forgot-password",
                    "/api/auth/verify-forgot-otp",
                    "/api/auth/reset-password",
                    "/api/health",
                    "/api/health/**",
                    "/api/db/health",
                    "/api/leaderboard"
                ).permitAll()

                // Các API còn lại yêu cầu đăng nhập
                .requestMatchers("/api/**").authenticated()

                // Những đường dẫn không thuộc API
                .anyRequest().permitAll()
            )

            // Không sử dụng form login mặc định
            .formLogin(AbstractHttpConfigurer::disable)

            // Không sử dụng HTTP Basic
            .httpBasic(AbstractHttpConfigurer::disable)

            // Kiểm tra JWT trong Authorization: Bearer
            .oauth2ResourceServer(oauth2 -> oauth2
                .jwt(jwt -> jwt
                    .jwtAuthenticationConverter(
                        jwtAuthenticationConverter
                    )
                )
            );

        return http.build();
    }
}
