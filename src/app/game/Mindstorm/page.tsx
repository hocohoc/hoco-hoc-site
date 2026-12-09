"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useProfile } from "@/app/components/auth-provider/authProvider";
import {
    checkCodingAnswer,
    getRandomCodingChallenge,
    getGameStats,
    type CodingChallenge,
} from "@/app/services/gameService";
import { getUserData } from "@/app/services/userService";

type Difficulty = "easy" | "medium" | "hard" | "all";
type SupportedLanguage = "python" | "cpp" | "java" | "blockly" | "scratch";

export default function MindstormPage() {
    const profile = useProfile();
    const user = profile;
    const [challenge, setChallenge] = useState<CodingChallenge | null>(null);
    const [userAnswer, setUserAnswer] = useState("");
    const [difficulty, setDifficulty] = useState<Difficulty>("all");
    const [feedback, setFeedback] = useState<{
        show: boolean;
        correct: boolean;
        message: string;
    }>({ show: false, correct: false, message: "" });
    const [stats, setStats] = useState({
        totalPoints: 0,
        challengesCompleted: 0,
    });
    const [loading, setLoading] = useState(false);
    const [userPoints, setUserPoints] = useState(0);

    const [userLanguage, setUserLanguage] =
        useState<SupportedLanguage>("python");

    const isBlockBased =
        userLanguage === "blockly" || userLanguage === "scratch";

    useEffect(() => {
        loadUserLanguage();
    }, [user]);

    useEffect(() => {
        if (userLanguage) {
            loadNewChallenge();
            loadStats();
            loadUserPoints();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, difficulty, userLanguage]);

    // The question bank is Python, so the game always shows Python.
    async function loadUserLanguage() {
        setUserLanguage("python");
    }

    async function loadNewChallenge() {
        if (!userLanguage) return;

        setLoading(true);
        const newChallenge = await getRandomCodingChallenge(
            user?.uid || "anonymous",
            difficulty
        );
        setChallenge(newChallenge);
        setUserAnswer("");
        setFeedback({ show: false, correct: false, message: "" });
        setLoading(false);
    }

    function handleDifficultyChange(newDifficulty: Difficulty) {
        setDifficulty(newDifficulty);
        setFeedback({ show: false, correct: false, message: "" });
    }

    async function loadStats() {
        if (!user) {
            setStats({ totalPoints: 0, challengesCompleted: 0 });
            return;
        }
        const gameStats = await getGameStats(user.uid);
        setStats({
            totalPoints: gameStats.totalPoints,
            challengesCompleted: gameStats.gamesCompleted,
        });
    }

    async function loadUserPoints() {
        if (!user) {
            setUserPoints(0);
            return;
        }
        const userData = await getUserData(user.uid);
        const gamePoints = userData?.scores?.["games"] || 0;
        setUserPoints(gamePoints);
    }

    async function handleSubmit() {
        if (loading || feedback.correct || !challenge || !userAnswer.trim()) return;

        setLoading(true);
        const result = await checkCodingAnswer(
            user?.uid || "anonymous",
            challenge,
            userAnswer.trim()
        );

        if (result.correct) {
            const pointsMsg = user
                ? (result.saveFailed
                    ? "Correct! Your points could not be saved. Points are only awarded while the event is live."
                    : `Correct! You earned ${result.pointsEarned} points!`)
                : `Correct! (Sign in to earn ${challenge.points} points)`;
            setFeedback({
                show: true,
                correct: true,
                message: pointsMsg,
            });
            await loadStats();
            await loadUserPoints();

        } else {
            setFeedback({
                show: true,
                correct: false,
                message: "Incorrect. Try again, or skip to the next challenge.",
            });
        }
        setLoading(false);
    }

    const difficultyColors: Record<Difficulty, string> = {
        easy: "bg-green-700 hover:bg-green-700",
        medium: "bg-yellow-700 hover:bg-yellow-700",
        hard: "bg-red-700 hover:bg-red-700",
        all: "bg-blue-700 hover:bg-blue-800",
    };

    function renderChallengeCode() {
        if (!challenge) return null;

        if (!isBlockBased) {
            return (
                <div className="bg-gray-900 rounded-lg p-6 font-mono text-sm overflow-x-auto">
                    <pre className="text-green-400 whitespace-pre-wrap">
                        {challenge.code}
                    </pre>
                </div>
            );
        }

        const lines = challenge.code.split(/\r?\n/);

        return (
            <div className="bg-gray-900 rounded-lg p-6 text-sm overflow-x-auto">
                <div className="flex flex-col gap-3">
                    {lines.map((line, idx) => (
                        <div
                            key={idx}
                            className="inline-flex items-center rounded-xl px-4 py-3 shadow-lg bg-blue-500/90 border border-blue-300"
                        >
                            <span className="font-semibold text-white">
                                {line}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-gray-900 to-black text-white flex flex-col items-center py-12 px-4">
            {/* Header */}
            <div className="w-full max-w-5xl mb-8">
                <Link
                    href="/game"
                    className="text-blue-400 hover:text-blue-300 mb-4 inline-block"
                >
                    ← Back to Games
                </Link>
                <div className="flex flex-wrap gap-3 justify-between items-center">
                    <h1 className="text-3xl sm:text-5xl font-bold">Mindstorm</h1>
                    <div className="flex items-center gap-4">
                        {user && (
                            <>
                                <div className="text-right">
                                    <p className="text-gray-400 text-sm">
                                        Language
                                    </p>
                                    <p className="text-xl font-bold text-blue-400 uppercase">
                                        {userLanguage}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-gray-400 text-sm">
                                        Your Total Game Points
                                    </p>
                                    <p className="text-3xl font-bold text-yellow-400">
                                        {userPoints}
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                </div>
                <p className="text-gray-300 mt-2">
                    {isBlockBased
                        ? "Predict what this program will say or output!"
                        : "Predict what the code will output!"}
                </p>
            </div>

            {/* Main Content */}
            <div className="w-full max-w-5xl">
                {/* Difficulty Selector */}
                <div className="flex gap-4 mb-6 flex-wrap">
                    {(["easy", "medium", "hard", "all"] as const).map((diff) => (
                        <button
                            key={diff}
                            aria-pressed={difficulty === diff}
                            onClick={() => handleDifficultyChange(diff)}
                            disabled={loading}
                            className={`px-6 py-3 rounded-lg font-bold transition ${
                                difficulty === diff
                                    ? difficultyColors[diff]
                                    : "bg-gray-700 hover:bg-gray-600"
                            } ${
                                loading
                                    ? "opacity-50 cursor-not-allowed"
                                    : ""
                            }`}
                        >
                            {diff.toUpperCase()}
                        </button>
                    ))}
                    {challenge && (
                        <div className="ml-auto flex items-center gap-2 px-4 py-3 bg-gray-800 rounded-lg">
                            <span className="text-xl font-bold text-yellow-400">
                                {challenge.points} pts
                            </span>
                        </div>
                    )}
                </div>

                {/* Challenge Display */}
                {!challenge && !loading && (
                    <div className="bg-gray-800 rounded-2xl p-8 sm:p-12 shadow-2xl text-center">
                        <h2 className="text-3xl font-bold mb-4">Congratulations!</h2>
                        <p className="text-xl text-gray-300">
                            You&apos;ve completed every {difficulty === "all" ? "" : `${difficulty} `}challenge.
                            {difficulty !== "all" && " Try another difficulty for more points."}
                        </p>
                    </div>
                )}
                {challenge && (
                    <div className="bg-gray-800 rounded-2xl p-4 sm:p-8 shadow-2xl">
                        <div className="mb-6">
                            <h2 className="text-2xl font-bold mb-4 text-blue-300">
                                {isBlockBased
                                    ? "What will this program output?"
                                    : "What will this code output?"}
                            </h2>

                            {renderChallengeCode()}
                        </div>

                        {/* Answer Input */}
                        <div className="mb-6">
                            <label htmlFor="mindstorm-answer" className="block text-lg mb-2 text-gray-300">
                                Enter the output:
                            </label>
                            <input
                                id="mindstorm-answer"
                                type="text"
                                value={userAnswer}
                                onChange={(e) => setUserAnswer(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !loading) {
                                        handleSubmit();
                                    }
                                }}
                                placeholder={
                                    isBlockBased
                                        ? "Type exactly what the sprite will say / what appears..."
                                        : "Type the exact output..."
                                }
                                readOnly={loading || feedback.correct}
                                className="w-full px-5 py-4 bg-gray-700 border-2 border-gray-600 rounded-lg text-white text-lg focus:border-blue-500 focus:outline-none disabled:opacity-50"
                            />
                            <p className="text-sm text-gray-400 mt-2">
                                Tip: Type exactly what you see, including
                                spaces and punctuation
                            </p>
                        </div>

                        {/* Submit Button */}
                        <button
                            onClick={handleSubmit}
                            aria-disabled={loading || feedback.correct || !userAnswer.trim()}
                            className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-bold text-lg transition"
                        >
                            {loading ? "Checking..." : "Check Answer"}
                        </button>

                        {/* Feedback */}
                        <div role="status" aria-live="polite" aria-atomic="true">
                    {feedback.show && (
                            <div
                                className={`mt-6 p-5 rounded-lg ${
                                    feedback.correct
                                        ? "bg-green-900 border-2 border-green-500"
                                        : "bg-red-900 border-2 border-red-500"
                                }`}
                            >
                                <p className="text-xl font-bold">
                                    {feedback.message}
                                </p>
                            </div>
                        )}
                        </div>
                        <button onClick={loadNewChallenge} disabled={loading} className="btn-secondary w-full mt-4">Next Challenge</button>
                    </div>
                )}

                {/* Stats */}
                {user && (
                    <div className="mt-8 grid grid-cols-2 gap-4">
                        <div className="bg-gray-800 rounded-lg p-6 text-center">
                            <p className="text-gray-400 text-sm mb-1">
                                Challenges Completed
                            </p>
                            <p className="text-4xl font-bold text-blue-400">
                                {stats.challengesCompleted}
                            </p>
                        </div>
                        <div className="bg-gray-800 rounded-lg p-6 text-center">
                            <p className="text-gray-400 text-sm mb-1">
                                Points Earned (This Game)
                            </p>
                            <p className="text-4xl font-bold text-yellow-400">
                                {stats.totalPoints}
                            </p>
                        </div>
                    </div>
                )}

                {/* Tutorial Section */}
                {!user && (
                    <div className="mt-8 bg-blue-900 bg-opacity-30 border border-blue-500 rounded-lg p-6">
                        <p className="text-blue-300 text-center">
                            Sign in to save your progress and earn points!
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
