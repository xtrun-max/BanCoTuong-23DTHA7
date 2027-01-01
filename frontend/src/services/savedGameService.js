import { apiRequest } from "./apiClient";

export function listSavedGames() {
    return apiRequest("/api/saved-games");
}

export function getSavedGame(id) {
    return apiRequest(`/api/saved-games/${encodeURIComponent(id)}`);
}

export function createSavedGame(payload) {
    return apiRequest("/api/saved-games", {
        method: "POST",
        body: JSON.stringify(payload)
    });
}

export function deleteSavedGame(id) {
    return apiRequest(`/api/saved-games/${encodeURIComponent(id)}`, {
        method: "DELETE"
    });
}
