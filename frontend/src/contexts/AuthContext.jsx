
import {
    createContext,
    useContext,
    useState,
    useEffect
} from "react";

import { getCurrentUser } from "../services/authService";

const AuthContext = createContext(null);

const USER_KEY = "kdt_user_profile";
const TOKEN_KEY = "kdt_access_token";

// Đọc thông tin đăng nhập đã lưu.
function getInitialAuth() {
    try {
        const token = sessionStorage.getItem(TOKEN_KEY);
        const storedUser = localStorage.getItem(USER_KEY);

        if (!token || !storedUser) {
            return {
                user: null,
                accessToken: null
            };
        }

        return {
            user: JSON.parse(storedUser),
            accessToken: token
        };
    } catch {
        return {
            user: null,
            accessToken: null
        };
    }
}

export function AuthProvider({ children }) {

    const [auth, setAuth] = useState(getInitialAuth);
    const [isCheckingAuth, setIsCheckingAuth] = useState(true);

    // Kiểm tra lại JWT khi tải ứng dụng.
    useEffect(() => {
        let active = true;

        const token = sessionStorage.getItem(TOKEN_KEY);

        if (!token) {
            setIsCheckingAuth(false);
            return;
        }

        getCurrentUser()
            .then(user => {
                if (!active) return;

                localStorage.setItem(
                    USER_KEY,
                    JSON.stringify(user)
                );

                setAuth({
                    user,
                    accessToken: token
                });
            })
            .catch(() => {
                if (!active) return;

                sessionStorage.removeItem(TOKEN_KEY);
                localStorage.removeItem(USER_KEY);

                setAuth({
                    user: null,
                    accessToken: null
                });
            })
            .finally(() => {
                if (active) {
                    setIsCheckingAuth(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    // Đăng nhập.
    const login = (userData, accessToken) => {
        if (!userData || !accessToken) {
            throw new Error(
                "Dữ liệu đăng nhập không hợp lệ"
            );
        }

        localStorage.setItem(
            USER_KEY,
            JSON.stringify(userData)
        );

        sessionStorage.setItem(
            TOKEN_KEY,
            accessToken
        );

        setAuth({
            user: userData,
            accessToken
        });
    };

    // Cập nhật thông tin người dùng từ response của Backend.
    const updateUserProfile = updatedUser => {
        if (!updatedUser || !updatedUser.id) {
            throw new Error(
                "Dữ liệu hồ sơ cập nhật không hợp lệ"
            );
        }

        localStorage.setItem(
            USER_KEY,
            JSON.stringify(updatedUser)
        );

        setAuth(current => ({
            ...current,
            user: updatedUser
        }));
    };

    // Đăng xuất.
    const logout = () => {
        localStorage.removeItem(USER_KEY);
        sessionStorage.removeItem(TOKEN_KEY);

        setAuth({
            user: null,
            accessToken: null
        });
    };

    return (
        <AuthContext.Provider
            value={{
                user: auth.user,
                accessToken: auth.accessToken,

                isLoggedIn: Boolean(
                    auth.user && auth.accessToken
                ),

                isCheckingAuth,
                login,
                logout,
                updateUserProfile
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth phải được sử dụng bên trong AuthProvider"
        );
    }

    return context;
}
