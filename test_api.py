import os
import tempfile

# Use a temporary data file so tests never change your real data
os.environ["DATA_FILE"] = os.path.join(tempfile.mkdtemp(), "data.json")

from fastapi.testclient import TestClient

import api
from graph_utils import build_graph

api.graph.clear()
api.graph.update(build_graph(range(1, 7),
    [(1, 2), (1, 3), (2, 4), (2, 5), (3, 4), (3, 6)]))
api.names.clear()
api.names.update({i: f"Member {i}" for i in range(1, 7)})
client = TestClient(api.app)


def ids(method="bfs"):
    data = client.get(f"/api/users/1/recommendations?method={method}").json()
    return [item["id"] for item in data]


assert ids("bfs") == ids("naive") == [4, 5, 6]
assert client.get("/api/users/1/compare").json()["identical"]
assert client.get("/api/users/99").status_code == 404

# an existing name opens that profile; a new name creates one
old = client.post("/api/users", json={"name": "member 1"}).json()
assert old["id"] == 1 and not old["new"]
new = client.post("/api/users", json={"name": "Asha"}).json()
assert new["id"] == 7 and new["new"]
assert client.post("/api/users", json={"name": " "}).status_code == 422
assert [p["id"] for p in client.get("/api/users?q=asha").json()] == [7]

pair = {"user_id": 1, "friend_id": 4}
assert client.post("/api/friendships", json=pair).status_code == 201
assert client.post("/api/friendships", json=pair).status_code == 409
assert 4 not in ids()
assert 4 in api.load_data()[0][1]          # saved to JSON

assert client.delete("/api/friendships/1/4").status_code == 200
assert 4 in ids()
assert client.delete("/api/friendships/1/4").status_code == 404
assert [p["id"] for p in client.get("/api/members?q=member").json()][:2] == [1, 2]
assert [p["id"] for p in client.get("/api/users/1/trace").json()["ranking"]] == ids()
assert len(client.get("/api/benchmarks").json()) == 5
print("All API tests passed")
