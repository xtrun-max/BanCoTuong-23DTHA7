import { Routes, Route } from "react-router";

import { AuthProvider } from "./contexts/AuthContext";

import AppLayout from "./components/layout/AppLayout";

import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import RoomsPage from "./pages/RoomsPage";
import RoomLobbyPage from "./pages/RoomLobbyPage";
import GamePage from "./pages/GamePage";
import ProfilePage from "./pages/ProfilePage";
import FriendsPage from "./pages/FriendsPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import MatchHistoryPage from "./pages/MatchHistoryPage";
import MatchReplayPage from "./pages/MatchReplayPage";
import SavedGamesPage from "./pages/SavedGamesPage";
import NotFoundPage from "./pages/NotFoundPage";

function App() {
    return (
        <AuthProvider>
            <Routes>
                <Route element={<AppLayout />}>

                    <Route path="/" element={<HomePage />} />

                    <Route path="/login" element={<LoginPage />} />

                    <Route path="/register" element={<RegisterPage />} />

                    <Route path="/rooms" element={<RoomsPage />} />

                    <Route path="/rooms/:roomCode" element={<RoomLobbyPage />} />

                    <Route path="/game/online/:roomCode" element={<GamePage />} />

                    <Route path="/game/spectate/:roomCode" element={<GamePage spectate />} />

                    <Route path="/game/:mode" element={<GamePage />} />

                    <Route path="/leaderboard" element={<LeaderboardPage />} />

                    <Route path="/history" element={<MatchHistoryPage />} />

                    <Route path="/replay/:matchId" element={<MatchReplayPage />} />

                    <Route path="/saved-games" element={<SavedGamesPage />} />

                    {/* Hồ sơ cá nhân */}
                    <Route path="/profile" element={<ProfilePage />} />

                    {/* Bạn bè */}
                    <Route path="/friends" element={<FriendsPage />} />

                    <Route path="*" element={<NotFoundPage />} />

                </Route>
            </Routes>
        </AuthProvider>
    );
}

export default App;
