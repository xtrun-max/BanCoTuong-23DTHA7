package com.kydaotranhhung.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.kydaotranhhung.backend.entity.ChatMessage;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    // Lấy 100 tin nhắn mới nhất để mở khung chat, sau đó service đảo lại tăng dần.
    List<ChatMessage> findTop100ByRoom_IdOrderBySentAtDescIdDesc(Long roomId);

    // Lấy các tin nhắn mới hơn ID cuối cùng mà frontend đã nhận.
    List<ChatMessage> findTop100ByRoom_IdAndIdGreaterThanOrderByIdAsc(
            Long roomId,
            Long afterId
    );
}
