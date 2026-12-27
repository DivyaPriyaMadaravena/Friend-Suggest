// Benchmarks and Process pages
const NAIVE = "#257de0", BFS = "#f47230";
const number = (value, digits = 0) =>
  value.toLocaleString("en-US", { maximumFractionDigits: digits });
const short = value =>
  value.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });

// ---------- Benchmarks ----------
function chart(title, rows, naiveKey, bfsKey) {
  const W = 640, H = 300, L = 55, R = 30, T = 10, B = 45;
  const all = rows.flatMap(r => [r[naiveKey], r[bfsKey]]);
  const low = Math.floor(Math.log10(Math.min(...all)));
  const high = Math.ceil(Math.log10(Math.max(...all)));
  const first = Math.log10(rows[0].users), last = Math.log10(rows[rows.length - 1].users);
  const x = users => L + (Math.log10(users) - first) / (last - first) * (W - L - R);
  const y = value => T + (high - Math.log10(value)) / (high - low) * (H - T - B);

  let svg = "";
  for (let p = low; p <= high; p++) {
    svg += `<line x1="${L}" x2="${W - R}" y1="${y(10 ** p)}" y2="${y(10 ** p)}" stroke="#e4e8f0"/>
      <text x="${L - 8}" y="${y(10 ** p) + 4}" text-anchor="end" font-size="11" fill="#5d6679">${short(10 ** p)}</text>`;
  }
  rows.forEach(r => {
    svg += `<text x="${x(r.users)}" y="${H - 25}" text-anchor="middle" font-size="11" fill="#5d6679">${short(r.users)}</text>`;
  });
  svg += `<text x="${W / 2}" y="${H - 5}" text-anchor="middle" font-size="12" fill="#5d6679">Users in the network</text>`;
  [[naiveKey, NAIVE, "Naive"], [bfsKey, BFS, "BFS"]].forEach(([key, colour, label]) => {
    const points = rows.map(r => `${x(r.users)},${y(r[key])}`).join(" ");
    svg += `<polyline points="${points}" fill="none" stroke="${colour}" stroke-width="2"/>`;
    rows.forEach(r => {
      svg += `<circle cx="${x(r.users)}" cy="${y(r[key])}" r="5" fill="${colour}">
        <title>${label}, ${number(r.users)} users: ${number(r[key], 3)}</title></circle>`;
    });
  });
  return `<div class="panel"><h2>${title}</h2>
    <p class="legend"><span><i style="background:${NAIVE}"></i>Naive</span>
    <span><i style="background:${BFS}"></i>Two-hop BFS</span></p>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">${svg}</svg></div>`;
}

loaders.benchmarks = async function () {
  const rows = await api("/benchmarks");
  const big = rows[rows.length - 1];
  const faster = r => r.naive_time_ms / r.bfs_time_ms;
  const fewer = 100 * (1 - big.bfs_users_examined / big.naive_users_examined);
  const table = (head, line) => `<div class="scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>
    ${rows.map(r => `<tr>${line(r).map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table></div>`;

  $("benchContent").innerHTML = `
    <div class="tiles">
      <div class="tile"><strong>${number(faster(big))}x</strong>faster at ${number(big.users)} users</div>
      <div class="tile"><strong>${fewer.toFixed(2)}%</strong>fewer users examined</div>
      <div class="tile"><strong>Same</strong>ranking from both methods on every test query</div>
    </div>
    ${chart("Average time per request (ms, log scale)", rows, "naive_time_ms", "bfs_time_ms")}
    ${chart("Users examined per request (log scale)", rows, "naive_users_examined", "bfs_users_examined")}
    <div class="panel"><h2>Speed</h2>${table(
      ["Users", "Friendships", "Naive (ms)", "BFS (ms)", "Speed-up"],
      r => [number(r.users), number(r.friendships), number(r.naive_time_ms, 2), number(r.bfs_time_ms, 3), number(faster(r)) + "x"])}</div>
    <div class="panel"><h2>Work done</h2>${table(
      ["Users", "Avg friends", "Naive friendship checks", "BFS friendships traversed", "Unique candidates"],
      r => [number(r.users), number(2 * r.friendships / r.users, 1), number(r.naive_friendship_checks), number(r.bfs_friendships_traversed), number(r.unique_candidates)])}</div>
    <div class="panel"><h2>Peak memory per request</h2>${table(
      ["Users", "Naive (KB)", "BFS (KB)"],
      r => [number(r.users), number(r.naive_peak_memory_mb * 1024, 1), number(r.bfs_peak_memory_mb * 1024, 1)])}</div>
    <div class="panel"><h2>What this means</h2><ul>
      <li>The naive time grows as the network grows, because it checks everyone.</li>
      <li>The BFS time follows how many friends people have, not how many users exist.</li>
      <li>BFS uses slightly more memory. That is the small price for the speed.</li>
    </ul>
    <h2>How we measured</h2>
    <p>Synthetic networks in 10 separate communities with some well-connected users.
    100 random users per size, 5 runs each. The benchmark stops with an error if the two rankings differ.</p></div>`;
};

// ---------- Process: the animated example ----------
const POSITION = { 1: [160, 30], 2: [80, 110], 3: [240, 110], 4: [160, 200], 5: [40, 200], 6: [280, 200] };
const EDGES = [[1, 2], [1, 3], [2, 4], [2, 5], [3, 4], [3, 6]];
const STEPS = [
  { title: "Start", text: "You are user 1. Lines show friendships.", lit: [1], counts: {} },
  { title: "Depth 1: your friends", text: "Visit 2 and 3. They are already friends, so they will never be suggested.", lit: [1, 2, 3], counts: {} },
  { title: "Look through friend 2", text: "Friend 2 knows 1, 4 and 5. Skip yourself. Count 4 and 5.", lit: [2, 4, 5], counts: { 4: 1, 5: 1 } },
  { title: "Look through friend 3", text: "Friend 3 knows 1, 4 and 6. User 4 appears again, so its count becomes 2.", lit: [3, 4, 6], counts: { 4: 2, 5: 1, 6: 1 } },
  { title: "Stop and rank", text: "Stop at depth 2. User 4 is first. Users 5 and 6 tie, so the smaller ID comes first.", lit: [4, 5, 6], counts: { 4: 2, 5: 1, 6: 1 } }
];
let step = 0;

function drawDemo() {
  const now = STEPS[step];
  const lines = EDGES.map(([a, b]) => `<line x1="${POSITION[a][0]}" y1="${POSITION[a][1]}"
    x2="${POSITION[b][0]}" y2="${POSITION[b][1]}" stroke="#c5ccdb" stroke-width="2"/>`).join("");
  const dots = Object.entries(POSITION).map(([id, [x, y]]) => {
    const lit = now.lit.includes(Number(id));
    return `<circle cx="${x}" cy="${y}" r="20" fill="${lit ? "#3538cd" : "#fff"}" stroke="#3538cd" stroke-width="2"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" fill="${lit ? "#fff" : "#3538cd"}">${id}</text>`;
  }).join("");
  $("demoGraph").innerHTML = `<svg viewBox="0 0 320 230">${lines}${dots}</svg>`;
  $("demoTitle").textContent = `Step ${step + 1} of ${STEPS.length}: ${now.title}`;
  $("demoText").textContent = now.text;
  const counts = Object.entries(now.counts).map(([id, c]) => `user ${id} = ${c}`).join(", ");
  $("demoTally").textContent = `Mutual-friend counts: ${counts || "none yet"}`;
  $("demoBack").disabled = step === 0;
  $("demoNext").disabled = step === STEPS.length - 1;
}

$("demoBack").addEventListener("click", () => { step--; drawDemo(); });
$("demoNext").addEventListener("click", () => { step++; drawDemo(); });
drawDemo();

// ---------- Process: your own network ----------
function tagRow(list, style) {
  const row = element("div", "tags");
  list.slice(0, 15).forEach(name => row.appendChild(element("span", "tag " + style, name)));
  if (list.length > 15) row.appendChild(element("span", "tag", `+${list.length - 15} more`));
  return row;
}

loaders.process = async function () {
  // The personal section only makes sense once a member has been chosen.
  $("ownTrace").hidden = !me;
  if (!me) return;
  const [data, timing] = await Promise.all([
    api(`/users/${me.id}/trace`), api(`/users/${me.id}/compare`)]);

  $("traceSummary").textContent = data.steps.length
    ? `The network has ${number(data.total_users)} users. BFS reached ${data.candidates} candidates through your ${data.steps.length} friends. ` +
      `Time now: BFS ${number(timing.bfs_ms, 3)} ms, naive ${number(timing.naive_ms, 3)} ms.`
    : "You have no friends yet. Add some in Connections, then come back.";

  $("traceSteps").replaceChildren(...data.steps.map(s => {
    const box = element("div", "step");
    box.append(element("b", "", `Through ${s.friend}: counted (green) and skipped (crossed out)`),
               tagRow(s.counted, "counted"), tagRow(s.skipped, "skipped"));
    return box;
  }));

  $("traceRanking").replaceChildren(...data.ranking.map((p, i) =>
    element("div", "step", `${i + 1}. ${p.name}: ${p.count} mutual friend(s)`)));
};
