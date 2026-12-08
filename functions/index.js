// Counts how many students at each school have points and stores it in
// aggregate/school-active-students, which the leaderboard divides by.
// Recounting from scratch covers quizzes and games and cannot drift.
//
// Deploy with:
//   npm --prefix functions install
//   npx firebase-tools@latest deploy --only functions:leaderboard
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { countActiveStudents } = require("./countActiveStudents");

initializeApp();

exports.updateActiveStudents = onSchedule(
  { schedule: "every 10 minutes", region: "us-central1", maxInstances: 1 },
  async () => {
    const db = getFirestore();
    const users = await db.collection("users").select("school", "scores").get();
    await db
      .doc("aggregate/school-active-students")
      .set(countActiveStudents(users.docs.map((d) => d.data())));
  }
);
