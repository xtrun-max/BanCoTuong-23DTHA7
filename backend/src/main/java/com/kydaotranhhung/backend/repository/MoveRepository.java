
package com.kydaotranhhung.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kydaotranhhung.backend.entity.Move;

public interface MoveRepository extends JpaRepository<Move, Long> {

    List<Move> findByChessMatch_IdOrderByMoveNumberAsc(Long matchId);

    Optional<Move> findByChessMatch_IdAndMoveNumber(
            Long matchId,
            Integer moveNumber
    );

    long countByChessMatch_Id(Long matchId);

    long countByChessMatch_IdAndPositionKey(Long matchId, String positionKey);

    List<Move> findTop120ByChessMatch_IdOrderByMoveNumberDesc(Long matchId);
}
