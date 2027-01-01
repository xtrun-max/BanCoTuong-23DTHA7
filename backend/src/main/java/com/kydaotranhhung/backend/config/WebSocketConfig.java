
package com.kydaotranhhung.backend.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig
        implements WebSocketMessageBrokerConfigurer {

    private final WebSocketJwtAuthInterceptor jwtAuthInterceptor;

    public WebSocketConfig(
            WebSocketJwtAuthInterceptor jwtAuthInterceptor) {

        this.jwtAuthInterceptor = jwtAuthInterceptor;
    }

    // Đăng ký endpoint để Frontend kết nối WebSocket
    @Override
    public void registerStompEndpoints(
            StompEndpointRegistry registry) {

        registry.addEndpoint("/ws")
            .setAllowedOrigins(
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "http://localhost:5174",
                "http://127.0.0.1:5174"
            );
    }

    // Cấu hình các đường dẫn STOMP
    @Override
    public void configureMessageBroker(
            MessageBrokerRegistry registry) {

        // Tin nhắn Frontend gửi đến Backend
        registry.setApplicationDestinationPrefixes("/app");

        // Broker:
        // /topic: chat / WebRTC và các kênh công khai theo phòng
        // /queue: các kênh riêng tư
        registry.enableSimpleBroker("/topic", "/queue");

        // Hỗ trợ destination riêng cho từng người dùng
        registry.setUserDestinationPrefix("/user");
    }

    // Kiểm tra JWT và quyền truy cập STOMP
    @Override
    public void configureClientInboundChannel(
            ChannelRegistration registration) {

        registration.interceptors(jwtAuthInterceptor);
    }
}
