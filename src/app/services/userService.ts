import { 
    Timestamp,
    arrayRemove,
    arrayUnion,
    doc,
    getDoc,
    increment,
    setDoc,
    updateDoc,
    collection,
    getDocs
} from "firebase/firestore";

import { auth, authProvider, db } from "../firebase/config";
import { User, signInWithPopup, signOut } from "firebase/auth";

export type Profile = {
    uid: string;
    email: string;
    creationDate: Timestamp;
    displayName: string;
    school: string;
    scores: { [section: string]: number };
    preferredLanguage: "python" | "cpp" | "java";
    admin: boolean;
    articlesStartedID: string[];
    articlesCompletedID: string[];
};

// -------------------------
// ALLOWED EMAIL EXCEPTIONS
// -------------------------
const ALLOWED_EXCEPTIONS = new Set([
    "daniel.gao6205@gmail.com",
    "mdhocohoc@gmail.com",
    "aryan.sharma0714@gmail.com",
    "ankitvmohanty5@gmail.com",
    "danielgaofei@gmail.com",
    "nickche433@gmail.com",
]);

// -------------------------
// SIGN-IN HANDLER
// -------------------------
// Callers don't handle errors, so report them here and resolve to null.
export async function signInOrRegister(): Promise<User | null> {
    console.log("Signing in...");
    try {
        return await signInWithGoogle();
    } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
            return null;
        }
        console.error("Sign-in failed:", err);
        alert(err instanceof Error && !code
            ? err.message
            : "Sign-in failed. Check your connection and try again.");
        return null;
    }
}

export async function logout() {
    await signOut(auth);
}

// -------------------------
// GOOGLE LOGIN (with school + exception whitelist restriction)
// -------------------------
export async function signInWithGoogle(): Promise<User> {
    const authResult = await signInWithPopup(auth, authProvider);
    const user = authResult.user;

    const email = user.email ?? "";
    const domain = email.split("@")[1] ?? "";

    const isSchoolEmail =
        domain === "inst.hcpss.org" || domain === "hcpss.org";
    const isException = ALLOWED_EXCEPTIONS.has(email);

    if (!isSchoolEmail && !isException) {
        // Block access
        await signOut(auth);
        throw new Error(
            "You must sign in with your school email (unless you are on the exception list)."
        );
    }

    // Accounts banned for breaking contest rules (banned/{email}, admin-written).
    const banned = await getDoc(doc(db, "banned/" + email.toLowerCase()));
    if (banned.exists()) {
        await signOut(auth);
        throw new Error(
            "This account has been removed from the Hour of Code contest. Contact your school if you have questions."
        );
    }

    return user;
}

// -------------------------
// USER PROFILE HELPERS
// -------------------------
export async function createUserProfile(
    user: User,
    school: string,
    preferredLanguage: "python" | "cpp" | "java"
): Promise<Profile> {
    const profile: Profile = {
        uid: user.uid,
        email: user.email!,
        displayName: user.displayName!,
        school,
        preferredLanguage,
        creationDate: Timestamp.fromDate(new Date()),
        scores: {},
        admin: false,
        articlesCompletedID: [],
        articlesStartedID: []
    };

    await setDoc(doc(db, "users/" + profile.uid), profile);
    console.log("Profile created!");

    // The sign-up counter is cosmetic: don't fail registration if it can't update,
    // since the profile above is already saved.
    try {
        await updateDoc(doc(db, "aggregate/stats"), {
            totalUsers: increment(1)
        });
    } catch (err) {
        console.error("Couldn't increment sign-up count:", err);
    }

    return profile;
}

export async function updateUserProfile(
    uid: string,
    preferredLanguage: "python" | "cpp" | "java"
) {
    await updateDoc(doc(db, "/users/" + uid), {
        preferredLanguage
    });
}

export async function updateStartedArticles(uid: string, articleID: string) {
    await updateDoc(doc(db, "/users/" + uid), {
        articlesStartedID: arrayUnion(articleID)
    });
}

export async function updateCompletedArticles(uid: string, articleID: string) {
    await updateDoc(doc(db, "/users/" + uid), {
        articlesCompletedID: arrayUnion(articleID),
        articlesStartedID: arrayRemove(articleID)
    });
}

export async function getUserData(uid: string): Promise<Profile | undefined> {
    console.log("Fetching user data...");
    try {
        let user = await getDoc(doc(db, "users/" + uid));
        return user.exists() ? (user.data() as Profile) : undefined;
    } catch (err) {
        return undefined;
    }
}

// Fetch ALL user profiles (for admin stats)
export async function getAllUsers(): Promise<Profile[]> {
    const snap = await getDocs(collection(db, "users"));
    return snap.docs.map((d) => {
        const data = d.data() as Profile;
        // ensure uid matches the document id just in case
        return { ...data, uid: d.id };
    });
}