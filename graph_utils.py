def build_graph(users, friendships):
    """Undirected graph: each user maps to a set of friends."""
    graph = {user: set() for user in users}

    for u, v in friendships:
        if u == v:
            raise ValueError(f"User {u} cannot befriend themselves")
        if u not in graph or v not in graph:
            raise ValueError(f"Unknown user in friendship ({u}, {v})")
        graph[u].add(v)   # sets ignore duplicate friendships
        graph[v].add(u)

    return graph