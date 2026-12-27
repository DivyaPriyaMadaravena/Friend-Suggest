import csv
import json
import os
import threading
import time
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from benchmark import calculate_metrics, generate_graph
from bfs_optimized import bfs_recommend
from naive import naive_recommend

ROOT = Path(__file__).parent
DATA_FILE = Path(os.getenv("DATA_FILE", ROOT / "data.json"))

FIRST = ("Rahul Priya Arjun Sneha Varun Anjali Kiran Meghana Vishal Divya Sanjay Pooja "
         "Nikhil Harika Manoj Keerthi Rohit Swathi Abhishek Lavanya Sai Deepika Ajay Bhavya "
         "Tarun Praveen Sravani Akash Mounika Chandu Ramesh Anusha Teja Naveen Kavya Suresh "
         "Ramya Vamsi Akshitha Harsha Sahithi Gopi Pavan Manasa Dinesh Sravya Abhi Nandini "
         "Karthik Sowmya Ravi Akhil Pallavi Mahesh Geetha Bharath Navya Siddhu Aishwarya "
         "Chaitanya").split()
LAST = ("Reddy Sharma Rao Iyer Nair Patel Gupta Verma Das Menon Shetty Joshi Kumar "
        "Singh Naidu Varma Pillai").split()


def sample_name(user_id):
    index = user_id - 1
    return f"{FIRST[index % len(FIRST)]} {LAST[index // len(FIRST) % len(LAST)]}"


def save_data(network, people):
    data = {"names": people,
            "friends": {user: sorted(friends) for user, friends in network.items()}}
    DATA_FILE.write_text(json.dumps(data))


def load_data():
    if DATA_FILE.exists():
        data = json.loads(DATA_FILE.read_text())
        if "friends" in data:   # an older data file is simply rebuilt
            network = {int(u): set(f) for u, f in data["friends"].items()}
            people = {int(u): n for u, n in data["names"].items()}
            return network, people
    network = generate_graph(1000, 3000)
    people = {user: sample_name(user) for user in network}
    save_data(network, people)
    return network, people


app = FastAPI(title="FriendSuggest")
graph, names = load_data()
lock = threading.Lock()   # one request reads or changes the data at a time
METHODS = {"bfs": bfs_recommend, "naive": naive_recommend}


class Profile(BaseModel):
    name: str


class Friendship(BaseModel):
    user_id: int
    friend_id: int


def require(user_id):
    if user_id not in graph:
        raise HTTPException(404, f"User {user_id} not found")


def person(user_id):
    return {"id": user_id, "name": names[user_id]}


@app.get("/api/users")
def search(q: str = ""):
    q = q.strip().lower()
    if len(q) < 2:
        return []
    with lock:
        return [person(u) for u, name in names.items() if q in name.lower()][:10]


@app.post("/api/users")
def open_profile(body: Profile):
    """Open the profile with this name, or create it if nobody has it."""
    name = " ".join(body.name.split())
    if not 2 <= len(name) <= 40:
        raise HTTPException(422, "Name must be 2 to 40 characters")
    with lock:
        for user_id, existing in names.items():
            if existing.lower() == name.lower():
                return {**person(user_id), "new": False}
        user_id = max(graph, default=0) + 1
        graph[user_id] = set()
        names[user_id] = name
        save_data(graph, names)
        return {**person(user_id), "new": True}


@app.get("/api/users/{user_id}")
def get_user(user_id: int):
    with lock:
        require(user_id)
        return {**person(user_id),
                "friends": [person(f) for f in sorted(graph[user_id])]}


@app.get("/api/users/{user_id}/recommendations")
def recommendations(user_id: int, method: str = "bfs",
                    limit: int = Query(10, ge=1, le=100)):
    if method not in METHODS:
        raise HTTPException(422, "method must be bfs or naive")
    with lock:
        require(user_id)
        ranking = METHODS[method](graph, user_id)[:limit]
        return [{**person(user), "mutual_count": count,
                 "mutual_friends": [names[f] for f in
                                    sorted(graph[user_id] & graph[user])]}
                for user, count in ranking]


@app.get("/api/users/{user_id}/compare")
def compare(user_id: int):
    """Run both approaches for one member so they can be shown side by side."""
    runs = 5
    with lock:
        require(user_id)
        results, times = {}, {}
        for name, method in METHODS.items():
            start = time.perf_counter()
            for _ in range(runs):
                results[name] = method(graph, user_id)
            times[name] = (time.perf_counter() - start) * 1000 / runs
        # same counting rules as the benchmark
        counts = calculate_metrics(graph, user_id, results["bfs"])

        def side(name, examined, checked):
            return {"ms": times[name], "users_examined": examined,
                    "friendships_checked": checked,
                    "candidates": len(results[name]),
                    "top": [{**person(u), "count": c} for u, c in results[name][:10]]}

        return {
            "identical": results["naive"] == results["bfs"], "runs": runs,
            "naive": side("naive", counts["naive_users_examined"],
                          counts["naive_friendship_checks"]),
            "bfs": side("bfs", counts["bfs_users_examined"],
                        counts["bfs_friendships_traversed"]),
        }


@app.post("/api/friendships", status_code=201)
def add_friend(body: Friendship):
    u, v = body.user_id, body.friend_id
    with lock:
        require(u)
        require(v)
        if u == v:
            raise HTTPException(400, "A user cannot befriend themselves")
        if v in graph[u]:
            raise HTTPException(409, "Already friends")
        graph[u].add(v)
        graph[v].add(u)
        save_data(graph, names)
    return {"user_id": u, "friend_id": v}


@app.delete("/api/friendships/{u}/{v}")
def remove_friend(u: int, v: int):
    with lock:
        require(u)
        require(v)
        if v not in graph[u]:
            raise HTTPException(404, "Not friends")
        graph[u].discard(v)
        graph[v].discard(u)
        save_data(graph, names)
    return {"removed": [u, v]}


@app.get("/api/members")
def members(q: str = "", limit: int = Query(24, ge=1, le=60)):
    """Names for the home page list and the add-friend search."""
    q = q.strip().lower()
    found = []
    with lock:
        for user_id, name in names.items():
            if q in name.lower():
                found.append({**person(user_id), "friend_count": len(graph[user_id])})
                if len(found) == limit:
                    break
    return found


@app.get("/api/benchmarks")
def benchmarks():
    """The measured results written by benchmark.py."""
    path = ROOT / "benchmark_results.csv"
    if not path.exists():
        raise HTTPException(404, "Run benchmark.py first")
    with open(path, newline="") as file:
        return [{key: float(value) for key, value in row.items()}
                for row in csv.DictReader(file)]


@app.get("/api/users/{user_id}/trace")
def trace(user_id: int):
    """The two-hop search written out step by step, for the Process page."""
    with lock:
        require(user_id)
        friends = graph[user_id]
        steps, counts = [], {}
        for friend in sorted(friends):
            counted, skipped = [], []
            for other in sorted(graph[friend]):
                if other == user_id or other in friends:
                    skipped.append(names[other])
                else:
                    counts[other] = counts.get(other, 0) + 1
                    counted.append(names[other])
            steps.append({"friend": names[friend],
                          "counted": counted, "skipped": skipped})
        ranking = sorted(counts.items(), key=lambda x: (-x[1], x[0]))
        return {"total_users": len(graph), "candidates": len(counts), "steps": steps,
                "ranking": [{**person(u), "count": c} for u, c in ranking[:10]]}


# Serve the screens. Keep this last, after all the API routes.
app.mount("/", StaticFiles(directory=ROOT / "frontend", html=True))
