
import random
import time
import tracemalloc
import csv
from naive import naive_recommend
from bfs_optimized import bfs_recommend


# Required benchmark datasets
DATASETS = [
    (1000, 3000),
    (10000, 30000),
    (50000, 200000),
    (100000, 500000),
    (500000, 2000000)
]
QUERIES = 100
RUNS = 5

random.seed(42)


# Generate a graph with 10 disconnected communities

# Generate a graph with 10 disconnected communities
# and varied user degrees
def generate_graph(num_users, num_friendships):

    graph = {
        user: set()
        for user in range(1, num_users + 1)
    }

    community_size = num_users // 10
    edges_added = 0

    # Each community has a small group of highly connected users
    hub_size = max(1, community_size // 20)

    while edges_added < num_friendships:

        community = random.randint(0, 9)

        start = community * community_size + 1
        end = start + community_size - 1

        # Select users with a bias towards community hubs
        if random.random() < 0.15:
            user1 = random.randint(start, start + hub_size - 1)
        else:
            user1 = random.randint(start, end)

        if random.random() < 0.15:
            user2 = random.randint(start, start + hub_size - 1)
        else:
            user2 = random.randint(start, end)

        # Avoid self-friendships and duplicate friendships
        if user1 != user2 and user2 not in graph[user1]:

            graph[user1].add(user2)
            graph[user2].add(user1)

            edges_added += 1

    return graph


# Measure execution time
def measure_algorithm(algorithm, graph, target):

    start_time = time.perf_counter()

    result = algorithm(graph, target)

    end_time = time.perf_counter()

    execution_time = (end_time - start_time) * 1000

    return result, execution_time


# Measure peak Python memory
def measure_memory(algorithm, graph, target):

    tracemalloc.start()

    algorithm(graph, target)

    current_memory, peak_memory = tracemalloc.get_traced_memory()

    tracemalloc.stop()

    return peak_memory / (1024 * 1024)


# Calculate operation metrics for one target
def calculate_metrics(graph, target, recommendations):

    direct_friends = graph[target]

    naive_users_examined = len(graph)

    naive_friendship_checks = (
        len(graph) - 1 - len(direct_friends)
    ) * len(direct_friends)

    bfs_users_examined = 1 + len(direct_friends) + len(recommendations)

    bfs_friendships_traversed = (
    len(direct_friends)
    + sum(
        len(graph[friend])
        for friend in direct_friends
    )
)

    unique_candidates = len(recommendations)

    return {
        "naive_users_examined": naive_users_examined,
        "naive_friendship_checks": naive_friendship_checks,
        "bfs_users_examined": bfs_users_examined,
        "bfs_friendships_traversed": bfs_friendships_traversed,
        "unique_candidates": unique_candidates
    }

# Save benchmark results to a CSV file
def save_results_to_csv(results):

    with open("benchmark_results.csv", "w", newline="") as file:

        writer = csv.DictWriter(
            file,
            fieldnames=[
                "users",
                "friendships",
                "naive_time_ms",
                "bfs_time_ms",
                "naive_users_examined",
                "naive_friendship_checks",
                "bfs_users_examined",
                "bfs_friendships_traversed",
                "unique_candidates",
                "naive_peak_memory_mb",
                "bfs_peak_memory_mb"
            ]
        )

        writer.writeheader()
        writer.writerows(results)

    print("\nBenchmark results saved to benchmark_results.csv")


# Benchmark one dataset
def benchmark_dataset(num_users, num_friendships):

    print("\n" + "=" * 50)
    print(f"Users: {num_users}")
    print(f"Friendships: {num_friendships}")
    print("=" * 50)

    graph = generate_graph(num_users, num_friendships)

    targets = random.sample(
        list(graph.keys()),
        min(QUERIES, num_users)
    )

    naive_times = []
    bfs_times = []

    # Average operation metrics
    naive_users_total = 0
    naive_checks_total = 0
    bfs_users_total = 0
    bfs_traversals_total = 0
    candidates_total = 0

    for run in range(RUNS):

        print(f"Benchmark run {run + 1}/{RUNS}")

        for target in targets:

            naive_result, naive_time = measure_algorithm(
                naive_recommend, graph, target
            )

            bfs_result, bfs_time = measure_algorithm(
                bfs_recommend, graph, target
            )

            if naive_result != bfs_result:
                raise ValueError("Algorithm results do not match!")

            naive_times.append(naive_time)
            bfs_times.append(bfs_time)

            metrics = calculate_metrics(
                graph, target, naive_result
            )

            naive_users_total += metrics["naive_users_examined"]
            naive_checks_total += metrics["naive_friendship_checks"]
            bfs_users_total += metrics["bfs_users_examined"]
            bfs_traversals_total += metrics["bfs_friendships_traversed"]
            candidates_total += metrics["unique_candidates"]

    total_queries = RUNS * len(targets)

    print("\n--- Average Benchmark Results ---")

    print(
        f"Naive Average Time: "
        f"{sum(naive_times) / total_queries:.4f} ms"
    )

    print(
        f"BFS Average Time: "
        f"{sum(bfs_times) / total_queries:.4f} ms"
    )

    print(
        "Naive Average Users Examined:",
        naive_users_total / total_queries
    )

    print(
        "Naive Average Friendship Checks:",
        naive_checks_total / total_queries
    )

    print(
        "BFS Average Users Examined:",
        bfs_users_total / total_queries
    )

    print(
        "BFS Average Friendships Traversed:",
        bfs_traversals_total / total_queries
    )

    print(
        "Average Unique Candidates:",
        candidates_total / total_queries
    )

    naive_memory = max(
        measure_memory(naive_recommend, graph, target) for target in targets
    )

    bfs_memory = max(
        measure_memory(bfs_recommend, graph, target) for target in targets
    )

    print(f"Naive Peak Memory: {naive_memory:.4f} MB")
    print(f"BFS Peak Memory: {bfs_memory:.4f} MB")

    print("All recommendation results match!")
    return {
    "users": num_users,
    "friendships": num_friendships,
    "naive_time_ms": sum(naive_times) / total_queries,
    "bfs_time_ms": sum(bfs_times) / total_queries,
    "naive_users_examined": naive_users_total / total_queries,
    "naive_friendship_checks": naive_checks_total / total_queries,
    "bfs_users_examined": bfs_users_total / total_queries,
    "bfs_friendships_traversed": bfs_traversals_total / total_queries,
    "unique_candidates": candidates_total / total_queries,
    "naive_peak_memory_mb": naive_memory,
    "bfs_peak_memory_mb": bfs_memory
}

# Main program
# Main program
if __name__ == "__main__":

    all_results = []

    for num_users, num_friendships in DATASETS:

        result = benchmark_dataset(
            num_users,
            num_friendships
        )

        all_results.append(result)

    save_results_to_csv(all_results)