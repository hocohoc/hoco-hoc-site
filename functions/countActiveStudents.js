// users: array of { school, scores } -> { [schoolId]: students with points }
function countActiveStudents(users) {
  const counts = {};
  for (const { school, scores } of users) {
    if (typeof school !== "string" || !school) continue;
    const total = Object.values(scores ?? {}).reduce(
      (sum, score) => sum + (Number(score) || 0),
      0
    );
    if (total > 0) counts[school] = (counts[school] ?? 0) + 1;
  }
  return counts;
}

module.exports = { countActiveStudents };
