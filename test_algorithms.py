import random

from graph_utils import build_graph
from naive import naive_recommend
from bfs_optimized import bfs_recommend


def check(name, n, friendships, expected, target=1):
    graph = build_graph(range(1, n + 1), friendships)
    assert naive_recommend(graph, target) == expected, f"{name}: naive is wrong"
    assert bfs_recommend(graph, target) == expected, f"{name}: BFS is wrong"
    print("PASS", name)


check("Example 1", 6, [(1, 2), (1, 3), (2, 4), (2, 5), (3, 4), (3, 6)],
      [(4, 2), (5, 1), (6, 1)])
check("Example 2", 5, [(1, 2), (1, 3), (2, 3), (2, 4), (3, 4)], [(4, 2)])
check("Exercise", 8, [(1, 2), (1, 3), (2, 4), (2, 5), (3, 5), (3, 6),
                      (4, 7), (5, 7), (6, 8)], [(5, 2), (4, 1), (6, 1)])
check("Isolated user", 3, [(2, 3)], [])
check("No friendships", 3, [], [])
check("Everyone already a friend", 3, [(1, 2), (2, 3), (1, 3)], [])
check("Duplicate friendship", 3, [(1, 2), (2, 1), (2, 3)], [(3, 1)])

try:
    build_graph([1], [(1, 1)])
    raise AssertionError("self-friendship was accepted")
except ValueError:
    print("PASS Self-friendship rejected")

random.seed(1)
for _ in range(200):
    users = range(1, 31)
    edges = [tuple(random.sample(users, 2)) for _ in range(60)]
    graph = build_graph(users, edges)
    for user in users:
        assert naive_recommend(graph, user) == bfs_recommend(graph, user)
print("PASS 200 random graphs: naive and BFS match")