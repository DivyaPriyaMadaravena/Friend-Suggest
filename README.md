# Friend Suggest

**"People you may know", found by searching your neighbourhood instead of the whole network.**

**Live app: https://friend-suggest.onrender.com**

> **~3,500× faster** and **99.98% fewer candidate examinations** than a full network scan at 500,000 users, with **identical rankings**.

The app runs on Render's free plan. If it has been idle, the first visit can take about a minute.

## Contents
- [Problem statement](#problem-statement)
- [Features](#features)
- [Algorithm](#algorithm)
- [Complexity](#complexity)
- [Benchmark results](#benchmark-results)
- [Architecture](#architecture)
- [API](#api)
- [Run locally](#run-locally)
- [Deployment](#deployment)
- [Design decisions and trade-offs](#design-decisions-and-trade-offs)
- [Edge cases](#edge-cases)
- [Limitations and next steps](#limitations-and-next-steps)
- [Team](#team)

## Problem statement
A social network can hold millions of users. Comparing one user with every other account to suggest connections costs more with each new member. The relevant people are usually close by: friends of friends.

Friend Suggest recommends people who share mutual friends with you, ranks them, shows why each one is suggested, and measures the gain over a full scan.

## Features
- Friend suggestions ranked by mutual friends, with the mutual friends listed
- Add and remove connections; suggestions update accordingly
- Live side-by-side comparison of the naive scan and two-hop BFS
- Step-by-step view of how the search works
- Benchmark graphs and tables for five network sizes
- No login required: choose or create a profile by name

## Screenshot
![Friend Suggest application](screenshot.png)

## Algorithm
The network is an **undirected graph**: users are vertices and friendships are edges, stored as an adjacency list of sets.

**Two-hop breadth-first search**
1. Start at the target user and visit direct friends.
2. Visit each friend's friends.
3. Skip the target and existing friends.
4. Count every arrival; the count is the number of mutual friends.
5. Sort by count (highest first), then by user ID (smallest first).

**Why BFS?** It explores level by level, so level two is exactly the set of friends of friends. Unlike textbook BFS, repeated arrivals are counted because each one is a mutual friend.

**Baseline:** the naive method checks every user for mutual friends. It verifies correctness and provides the performance comparison.

## Complexity
`V` users, `E` friendships, `d` friends of the target, `S` total size of those friends' lists, `C` candidates.

| | Naive full scan | Two-hop BFS |
|---|---|---|
| Time | O(V × d + C log C) | O(S + C log C) |
| Extra space | O(C) | O(C + d) |
| Grows with | Size of the network | Size of the neighbourhood |

In the worst case, for very highly connected users, BFS approaches O(V + E).

## Benchmark results
100 random users per network size, each method run 5 times per user. Data is synthetic (fixed seed), with separate communities and some highly connected users.

| Users | Friendships | Naive (ms) | BFS (ms) | Speed-up | Users examined by BFS |
|---:|---:|---:|---:|---:|---:|
| 1,000 | 3,000 | 0.83 | 0.048 | 17× | 40 |
| 10,000 | 30,000 | 7.77 | 0.048 | 163× | 52 |
| 50,000 | 200,000 | 41.93 | 0.094 | 444× | 94 |
| 100,000 | 500,000 | 85.14 | 0.137 | 624× | 162 |
| 500,000 | 2,000,000 | 330.39 | 0.095 | ~3,500× | 107 |

- The naive method examines every user.
- The network grew 500 times: naive time grew about 400 times, BFS time only about 2 times.
- BFS uses slightly more peak memory (about 0.029 MB against 0.026 MB at 500,000 users).
- Timings depend on the machine. Full data is in `benchmark_results.csv`.

![Execution time comparison](execution_time_comparison.png)
![Search work comparison](search_work_comparison.png)

## Architecture
```text
Browser (HTML, CSS, JavaScript)
        |  HTTP / JSON
FastAPI application (api.py), run by Uvicorn
        |-- Algorithms: bfs_optimized.py, naive.py
        |-- Graph in memory  <->  data.json
        |-- benchmark_results.csv
```

| File | Purpose |
|---|---|
| `api.py` | REST API and frontend serving |
| `bfs_optimized.py` | Two-hop BFS recommendation |
| `naive.py` | Full-scan recommendation |
| `graph_utils.py` | Graph building and validation |
| `benchmark.py` | Synthetic networks and measurements |
| `plot_results.py` | Result graphs |
| `test_algorithms.py`, `test_api.py` | Tests |
| `frontend/` | User interface |

## API
Interactive documentation is available at [`/docs`](https://friend-suggest.onrender.com/docs).

| Method and path | Purpose |
|---|---|
| `POST /api/users` | Open or create a profile by name |
| `GET /api/users?q=` | Search users by name |
| `GET /api/members` | List members with friend counts |
| `GET /api/users/{id}` | A user and their friends |
| `GET /api/users/{id}/recommendations` | Suggestions (`method=bfs` or `naive`) |
| `GET /api/users/{id}/compare` | Both methods side by side |
| `GET /api/users/{id}/trace` | Step-by-step search |
| `POST /api/friendships` | Add a friendship |
| `DELETE /api/friendships/{u}/{v}` | Remove a friendship |
| `GET /api/benchmarks` | Benchmark results |

## Run locally
Requires Python 3.10 or newer. Commands are for Windows PowerShell.

```powershell
git clone https://github.com/DivyaPriyaMadaravena/Friend-Suggest.git
cd Friend-Suggest
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn api:app --reload
```
Open http://127.0.0.1:8000

**Tests**
```powershell
.venv\Scripts\python test_algorithms.py
.venv\Scripts\python test_api.py
```

**Benchmark and graphs**
```powershell
.venv\Scripts\python benchmark.py
.venv\Scripts\python -m pip install matplotlib
.venv\Scripts\python plot_results.py
```

## Deployment
Deployed on Render: **https://friend-suggest.onrender.com**

| Setting | Value |
|---|---|
| Service type | Web Service (Python, Free) |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn api:app --host 0.0.0.0 --port $PORT` |

On the free plan the service sleeps when idle, and profiles or friendships added online are lost on restart. The sample network is then recreated.

## Design decisions and trade-offs

| Decision | Reason | Trade-off |
|---|---|---|
| Search depth of two | Only these users share a mutual friend | Distant users are not suggested |
| Mutual-friend ranking | Transparent and explainable | Ignores other profile signals |
| Adjacency sets | Fast lookup, no duplicates | More memory than arrays |
| Graph held in memory | Fast reads | Limited to one server |
| JSON persistence | No database setup | File rewritten on each change |
| Single lock | Consistent updates | Requests wait their turn |
| Plain JavaScript | No build step | Less structure than a framework |

## Edge cases
- No friends, or no new candidates: empty list
- Equal mutual counts: smaller ID first
- Duplicate friendships: stored once
- Self-friendship: rejected (400)
- Unknown user: 404
- Existing friendship: 409
- Invalid name or parameters: 422

## Limitations and next steps
- Data is synthetic: validate on a public social-network dataset
- No authentication, and identical names share a profile: add secure accounts
- File storage on one server: move to a database
- Mutual friends only: add more relevance signals
- Computed on each request: cache or precompute popular results

## Team
- Divya Priya Madaravena
- Thanmayee Kandagatla
- Sai Karthik Hanumandla
