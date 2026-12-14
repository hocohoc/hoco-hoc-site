import { 
    collection,
    getDocs,
    doc,
    setDoc,
    updateDoc,
    Timestamp,
    getDoc,
} from "firebase/firestore";
import { db } from "../firebase/config";
import { getAllSchools } from "./schoolsService";

export type Prize = {
    id: string;
    name: string;
    quantity: number;
    description: string;
    tier: "major" | "minor";
};

export type RaffleEntry = {
    uid: string;
    displayName: string;
    email: string;
    school?: string;
    points: number;
    entries: number; // points / 10
};

// aggregate/raffle is publicly readable, so a result holds only what the
// winners page shows: the winner's first name and school. Admins look up the
// full name and email from users/{uid} (see getWinnerContacts).
export type RaffleResult = {
    drawId?: string; // unique per draw; missing on results saved before it was added
    prizeId: string;
    prizeName: string;
    winnerUid: string;
    winnerName: string; // first name only (older results may hold the full name)
    winnerSchool?: string; // school id
    winnerEmail?: string; // only on results saved before this was removed
    timestamp: Timestamp;
};

export type PublicRaffleWinner = RaffleResult & {
    prizeTier?: Prize["tier"];
};

export function firstNameOf(name?: string): string {
    const [first] = (name ?? "").trim().split(/\s+/);
    return first || "Winner";
}

export type RaffleConfig = {
    pointsPerEntry: number;
    prizes: Prize[];
    results: RaffleResult[];
    active: boolean;
    createdAt: Timestamp;
};

const RAFFLE_DOC = "aggregate/raffle";

export const DEFAULT_PRIZES: Prize[] = [
    {
        id: "ipad",
        name: "Apple iPad",
        quantity: 1,
        description: "Apple iPad",
        tier: "major",
    },
    {
        id: "airpods",
        name: "Apple AirPods",
        quantity: 2,
        description: "One pair of Apple AirPods",
        tier: "major",
    },
];

type StoredPrize = Omit<Prize, "tier"> & {
    tier?: Prize["tier"];
};

type FirestoreRaffleConfig = Omit<RaffleConfig, "prizes"> & {
    prizes?: StoredPrize[];
};

function normalizePrizes(prizes?: StoredPrize[]): Prize[] {
    const source = prizes && prizes.length > 0 ? prizes : DEFAULT_PRIZES;
    return source.map((prize) => ({
        ...prize,
        tier: prize.tier ?? "minor",
    }));
}

function resolveSchoolName(school?: string): string | undefined {
    if (!school) return undefined;
    const match = getAllSchools().find((s) => s.id === school);
    return match?.name ?? school;
}

// Initialize raffle with default prizes
export async function initializeRaffle(prizes: Prize[]): Promise<void> {
    const config: RaffleConfig = {
        pointsPerEntry: 10,
        prizes: normalizePrizes(prizes),
        results: [],
        active: true,
        createdAt: Timestamp.now(),
    };

    await setDoc(doc(db, RAFFLE_DOC), config);
}

// Get raffle configuration
export async function getRaffleConfig(): Promise<RaffleConfig | null> {
    const snap = await getDoc(doc(db, RAFFLE_DOC));
    if (!snap.exists()) {
        return null;
    }
    const data = snap.data() as FirestoreRaffleConfig;
    return {
        ...data,
        prizes: normalizePrizes(data.prizes),
    };
}

// Get all raffle entries based on user points
export async function getRaffleEntries(): Promise<RaffleEntry[]> {
    const userSnap = await getDocs(collection(db, "users"));
    const pointsPerEntry = 10;

    return userSnap.docs
        // Disqualified students (set by an admin script) can't win prizes.
        .filter((doc) => doc.data().prizeEligible !== false)
        .map((doc) => {
            const data = doc.data();
            const totalPoints = (Object.values(data.scores || {}) as number[]).reduce(
                (sum: number, score: number) => sum + (score || 0),
                0
            );
            const entries = Math.floor(totalPoints / pointsPerEntry);

            return {
                uid: doc.id,
                displayName: data.displayName || "Unknown",
                email: data.email || "",
                school: typeof data.school === "string" ? data.school : undefined,
                points: totalPoints,
                entries,
            };
        })
        .filter((entry) => entry.entries > 0); // Only include users with at least 1 entry
}

// Roll raffle - select winners for each prize
export async function rollRaffle(): Promise<RaffleResult[]> {
    const config = await getRaffleConfig();
    if (!config) {
        throw new Error("Raffle not configured");
    }

    const entries = await getRaffleEntries();
    const results: RaffleResult[] = [];

    // Create weighted pool: each user appears in the pool once per entry
    const pool: RaffleEntry[] = [];
    entries.forEach((entry) => {
        for (let i = 0; i < entry.entries; i++) {
            pool.push(entry);
        }
    });

    if (pool.length === 0) {
        throw new Error("No raffle entries available");
    }

    // Each winner can win only once, so earlier results' winners are out too.
    const previousWinners = new Set((config.results || []).map((r) => r.winnerUid));
    let remaining = pool.filter((entry) => !previousWinners.has(entry.uid));
    if (remaining.length === 0) {
        throw new Error("No raffle entries available");
    }

    const drawnAt = Timestamp.now();
    const batchId = Math.random().toString(36).slice(2, 10);

    // For each prize, randomly select a winner from the pool
    for (const prize of config.prizes) {
        for (let i = 0; i < prize.quantity && remaining.length > 0; i++) {
            const winner = remaining[Math.floor(Math.random() * remaining.length)];

            results.push({
                drawId: `${batchId}-${results.length}`,
                prizeId: prize.id,
                prizeName: prize.name,
                winnerUid: winner.uid,
                winnerName: firstNameOf(winner.displayName),
                ...(winner.school ? { winnerSchool: winner.school } : {}),
                timestamp: drawnAt,
            });

            // Remove every ticket the winner holds, so nobody wins twice
            remaining = remaining.filter((entry) => entry.uid !== winner.uid);
        }
    }

    // Save results to Firebase. Write the whole array: arrayUnion would drop
    // results that compare equal.
    if (results.length > 0) {
        await updateDoc(doc(db, RAFFLE_DOC), {
            results: [...(config.results || []), ...results],
            active: false,
        });
    }

    return results;
}

// Get raffle results
export async function getRaffleResults(): Promise<RaffleResult[]> {
    const config = await getRaffleConfig();
    return config?.results || [];
}

// Public: reads only aggregate/raffle (world-readable), never users/{uid}.
// Returns first names only, without emails.
export async function getPublicRaffleWinners(): Promise<PublicRaffleWinner[]> {
    const config = await getRaffleConfig();
    const results = config?.results || [];

    if (results.length === 0) {
        return [];
    }

    const prizeTierMap = new Map(
        (config?.prizes ?? DEFAULT_PRIZES).map((prize) => [prize.id, prize.tier])
    );

    return results.map((result) => ({
        drawId: result.drawId,
        prizeId: result.prizeId,
        prizeName: result.prizeName,
        winnerUid: result.winnerUid,
        winnerName: firstNameOf(result.winnerName),
        winnerSchool: resolveSchoolName(result.winnerSchool),
        timestamp: result.timestamp,
        prizeTier: prizeTierMap.get(result.prizeId) ?? "minor",
    }));
}

// Admin only (rules allow admins to read users/{uid}): full name and email of
// each winner, for contacting them.
export async function getWinnerContacts(
    uids: string[]
): Promise<Record<string, { displayName?: string; email?: string }>> {
    const unique = Array.from(new Set(uids.filter(Boolean)));
    const entries = await Promise.all(
        unique.map(async (uid) => {
            try {
                const snap = await getDoc(doc(db, "users/" + uid));
                const data = snap.exists() ? snap.data() : undefined;
                return [uid, { displayName: data?.displayName, email: data?.email }] as const;
            } catch {
                return [uid, {}] as const;
            }
        })
    );
    return Object.fromEntries(entries);
}

export async function saveRafflePrizes(prizes: Prize[]): Promise<void> {
    const normalized = normalizePrizes(prizes);
    const ref = doc(db, RAFFLE_DOC);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
        const config: RaffleConfig = {
            pointsPerEntry: 10,
            prizes: normalized,
            results: [],
            active: true,
            createdAt: Timestamp.now(),
        };
        await setDoc(ref, config);
        return;
    }

    await updateDoc(ref, { prizes: normalized });
}

// Reset raffle
export async function resetRaffle(prizes: Prize[]): Promise<void> {
    const config: RaffleConfig = {
        pointsPerEntry: 10,
        prizes: normalizePrizes(prizes),
        results: [],
        active: true,
        createdAt: Timestamp.now(),
    };

    await setDoc(doc(db, RAFFLE_DOC), config);
}
