
/*
 * KỲ ĐẠO TRANH HÙNG
 * BÀI 08.7 – AI DIFFICULTY CONFIGURATION
 *
 * Cấu hình độ khó của AI.
 */

export const AI_DIFFICULTIES = {
    easy: {
        label: "Dễ",
        depth: 1,
        description: "AI phân tích nhanh, ít nước đi."
    },

    medium: {
        label: "Trung bình",
        depth: 2,
        description: "AI phân tích nước đi và phản ứng đối thủ."
    },

    hard: {
        label: "Khó",
        depth: 3,
        description: "AI phân tích sâu hơn, nhiều khả năng hơn."
    }
};

// Mặc định khi bắt đầu trận đấu.
export const DEFAULT_AI_DIFFICULTY = "medium";
