
package com.kydaotranhhung.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kydaotranhhung.backend.entity.RoomMember;

public interface RoomMemberRepository
        extends JpaRepository<RoomMember, Long> {

    // Lấy danh sách người chơi trong phòng
    List<RoomMember> findByRoom_Id(Long roomId);

    // Tìm thành viên theo phòng và người dùng
    Optional<RoomMember> findByRoom_IdAndUser_Id(
            Long roomId, Long userId);

    // Kiểm tra người chơi đã tham gia phòng chưa
    boolean existsByRoom_IdAndUser_Id(
            Long roomId, Long userId);

    // Kiểm tra màu quân đã có người sử dụng chưa
    boolean existsByRoom_IdAndPlayerColor(
            Long roomId, String playerColor);

    // Đếm số người chơi trong phòng
    long countByRoom_Id(Long roomId);

    // Lấy danh sách phòng mà người chơi đã tham gia
    List<RoomMember> findByUser_IdOrderByJoinedAtDesc(Long userId);

    // Xóa thành viên khỏi phòng
    void deleteByRoom_IdAndUser_Id(Long roomId, Long userId);
}
