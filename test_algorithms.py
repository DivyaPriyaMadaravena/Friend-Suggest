from graph_utils import build_graph
from naive import naive_recommend
from bfs_optimized import bfs_recommend


def test_case(name, users, friendships, target, expected):

    graph = build_graph(users, friendships)

    naive_result = naive_recommend(graph, target)
    bfs_result = bfs_recommend(graph, target)

    print(f"\n{name}")
    print("Naive:", naive_result)
    print("BFS:", bfs_result)
    print("Expected:", expected)
    print("Passed:", naive_result == bfs_result == expected)


# Test 1: Isolated user
test_case(
    "Isolated User",
    [1, 2, 3],
    [(2, 3)],
    1,
    []
)

# Test 2: User with no friends
test_case(
    "No Friends",
    [1, 2, 3],
    [],
    1,
    []
)

# Test 3: Multiple mutual friends
test_case(
    "Multiple Mutual Friends",
    [1, 2, 3, 4],
    [(1, 2), (1, 3), (2, 4), (3, 4)],
    1,
    [(4, 2)]
)

# Test 4: Equal mutual-friend counts
test_case(
    "Tie Ranking",
    [1, 2, 3, 4, 5],
    [(1, 2), (1, 3), (2, 4), (3, 5)],
    1,
    [(4, 1), (5, 1)]
)

# Test 5: Existing direct friend must be excluded
test_case(
    "Exclude Direct Friends",
    [1, 2, 3],
    [(1, 2), (2, 3), (1, 3)],
    1,
    []
)