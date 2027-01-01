import { apiRequest } from "./apiClient";

export function joinMatchmaking(timeLimitSeconds = 600, incrementSeconds = 0) {
    return apiRequest("/api/matchmaking/join", {
        method: "POST",
        body: JSON.stringify({ timeLimitSeconds, incrementSeconds })
    });
}

export function leaveMatchmaking() {
    return apiRequest("/api/matchmaking/leave", {
        method: "POST"
    });
}

export function getMatchmakingStatus() {
    return apiRequest("/api/matchmaking/status");
}
