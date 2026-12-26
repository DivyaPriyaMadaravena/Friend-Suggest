# FriendSuggest

**"People you may know" for a campus and alumni network**, built on two-hop BFS and mutual-friend ranking.

| At 500,000 users and 2,000,000 friendships | Naive full scan | Two-hop BFS |
|---|---|---|
| Average latency | 661 ms | 0.12 ms |
| Users examined per query | 500,000 | 94 |
| Ranking returned | identical | identical |

![FriendSuggest screenshot](docs/screenshot-compare.png)

**Contents:** [Problem](#problem) · [Algorithm](#algorithm) · [Complexity](#complexity) · [Trade-offs](#trade-offs) · [Setup](#setup) · [API](#api) · [Benchmark results](#benchmark-results) · [Deployment](#deployment-render-free-tier)

## Problem
Students and alumni often know of each other only through friends. Given a member,
suggest people they are likely to know, ranked by number of mutual friends (ties:
smaller user ID), never suggesting themselves or an existing friend. Each suggestion
shows the mutual friends, so the user can see why it appeared.

The members are synthetic. Mutual friends is one signal; real products such as
Facebook or LinkedIn combine many, and this project does not model them.

## Algorithm
Users are vertices and friendships are undirected edges, stored as
`dict[user] -> set(friends)`.

**Two-hop BFS:** level 1 is the friend set. Expand each friend once; every
neighbour that is not the target or already a friend gets +1. The final tally is
exactly its mutual-friend count. Traversal stops at depth 2.

**Why BFS:** it explores level by level, so depth 2 is a natural stopping point and
the work depends on the target's neighbourhood, not the size of the network.
Depth-first search would need extra bookkeeping to get distances right.

**Why adjacency sets:** O(1) average friendship checks and no duplicate edges. An
adjacency matrix would need V² cells (2.5 x 10^11 for 500,000 users).

### Worked example
Suggestions for user 1:

```mermaid
graph LR
  u1((1: you)) --- u2((2))
  u1 --- u3((3))
  u2 --- u4((4))
  u2 --- u5((5))
  u3 --- u4
  u3 --- u6((6))
```

| Rank | User | Mutual friends |
|---|---|---|
| 1 | 4 | 2 and 3 |
| 2 | 5 | 2 |
| 3 | 6 | 3 |

Users 2 and 3 are already friends, so they are left out. Users 5 and 6 tie, so the
smaller ID comes first.

## Complexity
V users, d(u) friends of the target, S adjacency entries examined, C candidates.

| | Naive full scan | Two-hop BFS |
|---|---|---|
| Time | O(V · d(u) + C log C) | O(S + C log C) |
| Auxiliary space | O(C) | O(C + d(u)) |

The naive version here keeps only users with a mutual friend, hence O(C) space;
a version that stores a score for every user would use O(V).

## Trade-offs
- Computed on every request: always fresh, nothing to invalidate. Precomputing
  would make reads cheaper but every new friendship changes many users' lists.
- All candidates are sorted. A heap of size k would give O(C log k); at the
  candidate counts seen on ordinary users the gain would be small.
- The graph lives in memory, with one lock for consistency. Added friendships are
  lost on restart, and requests are served one at a time through the graph.
- People with no friends get no suggestions (cold start). Fixing that needs other
  signals such as department or batch.

## Setup
Needs Python 3.10+ and Node 20.19+ (or 22.12+).

```bash
python -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
pytest -q backend/tests

# terminal only
python -m backend.cli --users 6 --edges 1-2,1-3,2-4,2-5,3-4,3-6 --user 1

# app on http://localhost:8000
cd frontend
npm ci
npm run build
cd ..
uvicorn backend.app.server:app
```
`GRAPH_USERS` and `GRAPH_EDGES` change the demo graph (default 10,000 / 30,000).

## API
| Method and path | Purpose |
|---|---|
| `GET /api/health` | graph size |
| `GET /api/users?q=&limit=` | search by name or ID |
| `GET /api/users/{id}` | profile and friends |
| `GET /api/users/{id}/recommendations?method=bfs\|naive&limit=` | ranked suggestions and counters |
| `GET /api/users/{id}/compare` | run both and compare |
| `POST /api/friendships` | `{"user_id": 1, "friend_id": 4}` |

## Benchmark results
100 random users per dataset, 5 runs, seeded data. Python 3.13.18, Linux x86_64,
2-core virtual machine. Timings will differ on your hardware.

Reproduce: `python -m benchmark.run_benchmark`, then `python benchmark/plot_results.py`.
The full run takes a long time, mostly the naive scan at 500,000 users; `--quick` is a short check.

| Users / friendships | Naive (ms) | BFS (ms) | Speed-up | Naive p95 | BFS p95 | Set-intersection scan (ms) |
|---|---|---|---|---|---|---|
| 1,000 / 3,000 | 0.433 | 0.028 | 16x | 1.04 | 0.083 | 0.210 |
| 10,000 / 30,000 | 6.95 | 0.051 | 136x | 11.25 | 0.112 | 3.67 |
| 50,000 / 200,000 | 52.70 | 0.089 | 591x | 97.07 | 0.208 | 27.69 |
| 100,000 / 500,000 | 147 | 0.148 | 989x | 306 | 0.336 | 70.90 |
| 500,000 / 2,000,000 | 661 | 0.121 | 5,457x | 1,147 | 0.273 | 359 |

| Users / friendships | Users examined (naive / BFS) | Relationships traversed (naive / BFS) | Unique candidates | Examinations avoided |
|---|---|---|---|---|
| 1,000 / 3,000 | 1,000 / 53 | 5,450 / 73 | 46 | 94.73% |
| 10,000 / 30,000 | 10,000 / 50 | 55,437 / 66 | 43 | 99.50% |
| 50,000 / 200,000 | 50,000 / 80 | 352,911 / 112 | 72 | 99.84% |
| 100,000 / 500,000 | 100,000 / 138 | 1,095,760 / 212 | 126 | 99.86% |
| 500,000 / 2,000,000 | 500,000 / 94 | 4,019,805 / 131 | 85 | 99.98% |

| Users / friendships | Query peak, naive (MB) | Query peak, BFS (MB) | Process peak RSS (MB) | Degree min / median / max | Identical rankings |
|---|---|---|---|---|---|
| 1,000 / 3,000 | 0.004 | 0.014 | 21 | 0 / 5 / 85 | yes |
| 10,000 / 30,000 | 0.004 | 0.014 | 28 | 0 / 5 / 68 | yes |
| 50,000 / 200,000 | 0.005 | 0.016 | 65 | 0 / 6 / 138 | yes |
| 100,000 / 500,000 | 0.011 | 0.034 | 121 | 0 / 8 / 155 | yes |
| 500,000 / 2,000,000 | 0.013 | 0.056 | 450 | 0 / 6 / 142 | yes |

![Latency](docs/latency.png)
![Users examined](docs/examined.png)

**Reading the numbers**
- Naive latency grows with V. BFS latency follows neighbourhood size, which is why
  it dips at 500,000 users: that graph has a lower average degree (8) than the
  100,000 one (10).
- The set-intersection scan is a stronger baseline (the inner loop runs in C). It is
  about twice as fast as the plain naive loop but still grows with V.
- BFS uses slightly *more* memory per query than the naive loop, because it keeps a
  tally for every candidate. Both are tiny next to the graph itself.
- "Users examined" for BFS counts the target, friends and distinct candidates.

### Very well-connected users
One extra user with d friends in the 100,000-user graph (`python -m benchmark.hub_stress`).

| Target's friends | BFS (ms) | Naive (ms) | Relationships traversed (BFS / naive) | Candidates |
|---|---|---|---|---|
| 10 | 0.028 | 124 | 82 / 999,900 | 62 |
| 100 | 0.615 | 686 | 1,275 / 9,990,000 | 1,063 |
| 1,000 | 18.57 | 7,944 | 12,028 / 99,000,000 | 9,080 |
| 5,000 | 65.89 | 36,196 | 60,980 / 475,000,000 | 34,489 |

BFS cost rises with the sum of the friends' degrees. It stays well ahead here, but a
real system would cache hub results, sample their friends or precompute offline.

## Deployment (Render free tier)
1. Push this repository to GitHub.
2. In Render choose New, then Blueprint, and select the repository (`render.yaml`).
3. Open the URL it gives you and check `/api/health`.

Free services sleep after 15 minutes without traffic and take about a minute to wake,
so open the link before a demo.

Live URL: not deployed yet.

## Layout
```
backend/app    graph, recommenders, data generator, API
backend/tests  sample cases, edge cases, random naive-vs-BFS comparison
benchmark      benchmark, hub stress test, plots, raw results
frontend       React UI
docs           charts, screenshots, interview notes
```
