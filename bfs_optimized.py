from collections import deque


def bfs_recommend(graph, target):

    # Find direct friends
    direct_friends = graph[target]

    # Store mutual friend counts
    mutual_count = {}

    # Initialize queue
    queue = deque()

    # Start BFS from target at depth 0
    queue.append((target, 0))

    # Explore the graph
    while queue:

        current, depth = queue.popleft()

        # Stop after two hops
        if depth == 2:
            continue

        # Visit current user's friends
        for neighbor in graph[current]:

            # Explore direct friends
            if depth == 0:

                queue.append((neighbor, 1))

            else:

                # Exclude target
                if neighbor == target:
                    continue

                # Exclude existing friends
                if neighbor in direct_friends:
                    continue

                # Count mutual friends
                mutual_count[neighbor] = (
                    mutual_count.get(neighbor, 0) + 1
                )

    # Rank recommendations
    result = sorted(
        mutual_count.items(),
        key=lambda x: (-x[1], x[0])
    )

    return result