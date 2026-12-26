def build_graph(users, friendships):

    graph = {}

    # Create an empty list for every user
    for user in users:
        graph[user] = set()

    # Add friendships in both directions
    for u, v in friendships:
        graph[u].add(v)
        graph[v].add(u)

    return graph