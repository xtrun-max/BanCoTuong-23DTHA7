package com.kydaotranhhung.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kydaotranhhung.backend.entity.SavedGame;

public interface SavedGameRepository extends JpaRepository<SavedGame, Long> {

    List<SavedGame> findByUser_IdOrderByUpdatedAtDesc(Long userId);

    Optional<SavedGame> findByIdAndUser_Id(Long id, Long userId);

    void deleteByIdAndUser_Id(Long id, Long userId);
}
