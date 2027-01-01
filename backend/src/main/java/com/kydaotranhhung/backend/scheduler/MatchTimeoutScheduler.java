package com.kydaotranhhung.backend.scheduler;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.kydaotranhhung.backend.repository.ChessMatchRepository;
import com.kydaotranhhung.backend.service.MatchDisconnectService;
import com.kydaotranhhung.backend.service.MatchService;

@Component
public class MatchTimeoutScheduler {

    private static final Logger log =
            LoggerFactory.getLogger(MatchTimeoutScheduler.class);

    private final ChessMatchRepository chessMatchRepository;
    private final MatchService matchService;
    private final MatchDisconnectService matchDisconnectService;

    public MatchTimeoutScheduler(
            ChessMatchRepository chessMatchRepository,
            MatchService matchService,
            MatchDisconnectService matchDisconnectService) {

        this.chessMatchRepository = chessMatchRepository;
        this.matchService = matchService;
        this.matchDisconnectService = matchDisconnectService;
    }

    // Kiểm tra TIMEOUT và quá hạn mất kết nối mỗi giây
    @Scheduled(
        fixedDelay = 1000,
        initialDelay = 1000
    )
    public void checkExpiredMatches() {

        List<Long> roomIds;

        try {
            roomIds = chessMatchRepository.findPlayingRoomIds();
        } catch (Exception e) {
            log.error("Không thể lấy danh sách trận đấu đang diễn ra", e);
            return;
        }

        for (Long roomId : roomIds) {
            try {
                matchService.processTimeoutIfExpired(roomId);
            } catch (Exception e) {
                log.error(
                        "Lỗi kiểm tra TIMEOUT cho roomId={}",
                        roomId,
                        e
                );
            }
        }

        // Xử thua các kỳ thủ mất kết nối quá thời gian ân hạn
        for (MatchDisconnectService.PendingDisconnect pd :
                matchDisconnectService.drainExpiredDisconnects()) {
            try {
                matchService.finishByDisconnect(pd.roomId(), pd.userId());
            } catch (Exception e) {
                log.error(
                        "Lỗi xử lý DISCONNECT cho roomId={}, userId={}",
                        pd.roomId(),
                        pd.userId(),
                        e
                );
            }
        }
    }
}
