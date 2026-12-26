def naive_recommend(graph, target):

    # Find direct friends
    direct_friends = graph[target]

    # Store recommendations
    recommendations = {}

    # Examine every user
    for user in graph:

        # Exclude target user
        if user == target:
            continue

        # Exclude existing friends
        if user in direct_friends:
            continue

        # Count mutual friends
        count = 0

        for friend in direct_friends:

            if friend in graph[user]:
                count += 1

        # Store eligible candidates
        if count > 0:
            recommendations[user] = count

    # Sort by mutual count, then user ID
    result = sorted(
        recommendations.items(),
        key=lambda x: (-x[1], x[0])
    )

    return result