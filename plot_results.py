
import csv
import matplotlib.pyplot as plt

# Read benchmark results from CSV
users = []
naive_times = []
bfs_times = []
naive_examined = []
bfs_examined = []

with open("benchmark_results.csv", "r") as file:
    reader = csv.DictReader(file)

    for row in reader:
        users.append(int(row["users"]))
        naive_times.append(float(row["naive_time_ms"]))
        bfs_times.append(float(row["bfs_time_ms"]))
        naive_examined.append(float(row["naive_users_examined"]))
        bfs_examined.append(float(row["bfs_users_examined"]))

# Graph 1: Execution Time Comparison
plt.figure(figsize=(10, 6))

plt.plot(users, naive_times, marker="o", label="Naive Algorithm")
plt.plot(users, bfs_times, marker="o", label="BFS Algorithm")

plt.xlabel("Number of Users")
plt.ylabel("Average Execution Time (ms)")
plt.title("Execution Time vs Network Size")
plt.legend()
plt.grid(True)
plt.xscale("log")
plt.yscale("log")
plt.tight_layout()

plt.savefig("execution_time_comparison.png")
plt.show()

# Graph 2: Users Examined Comparison
plt.figure(figsize=(10, 6))

plt.plot(users, naive_examined, marker="o", label="Naive Algorithm")
plt.plot(users, bfs_examined, marker="o", label="BFS Algorithm")

plt.xlabel("Number of Users")
plt.ylabel("Average Users Examined / Expanded")
plt.title("Search Work vs Network Size")
plt.legend()
plt.grid(True)
plt.xscale("log")
plt.yscale("log")
plt.tight_layout()

plt.savefig("search_work_comparison.png")
plt.show()

print("Both graphs saved successfully!")
