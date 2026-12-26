
// 60 friends database

const names = [
    "Rahul", "Priya", "Arjun", "Sneha", "Varun",
    "Anjali", "Kiran", "Meghana", "Vishal", "Divya",
    "Sanjay", "Pooja", "Nikhil", "Harika", "Manoj",
    "Keerthi", "Rohit", "Swathi", "Abhishek", "Lavanya",
    "Sai", "Deepika", "Ajay", "Bhavya", "Tarun",
    "Praveen", "Sravani", "Akash", "Mounika", "Chandu",
    "Ramesh", "Anusha", "Teja", "Naveen", "Kavya",
    "Suresh", "Ramya", "Vamsi", "Akshitha", "Harsha",
    "Sahithi", "Gopi", "Pavan", "Manasa", "Dinesh",
    "Sravya", "Abhi", "Nandini", "Karthik", "Sowmya",
    "Ravi", "Akhil", "Pallavi", "Mahesh", "Geetha",
    "Bharath", "Navya", "Siddhu", "Aishwarya", "Chaitanya"
];

// Different hobbies for friends

const interestOptions = [
    "coding", "music", "sports", "reading",
    "gaming", "travel", "dance", "cricket",
    "photography", "cooking", "movies", "technology",
    "painting", "football", "writing"
];

const emojis = ["👨🏻", "👩🏻", "👨🏽", "👩🏽", "🧑🏻", "👩🏼"];

// Create friends

const friends = names.map((name, index) => {
    return {
        name: name,
        interests: [
            interestOptions[index % interestOptions.length],
            interestOptions[(index + 3) % interestOptions.length],
            interestOptions[(index + 7) % interestOptions.length]
        ]
    };
});

// Get saved friends

function getAddedFriends() {
    try {
        const saved = JSON.parse(
            localStorage.getItem("addedFriends") || "[]"
        );

        return Array.isArray(saved) ? saved : [];
    } catch (error) {
        return [];
    }
}

// Save friends

function saveAddedFriends(list) {
    localStorage.setItem(
        "addedFriends",
        JSON.stringify(list)
    );
}

// Add or remove friend

function toggleFriend(name) {
    let addedFriends = getAddedFriends();

    const existingIndex = addedFriends.findIndex(
        friend => friend.name === name
    );

    if (existingIndex !== -1) {
        addedFriends.splice(existingIndex, 1);
    } else {
        const selectedFriend = friends.find(
            friend => friend.name === name
        );

        if (selectedFriend) {
            addedFriends.push(selectedFriend);
        }
    }

    saveAddedFriends(addedFriends);

    displaySuggestions();
}

// Display matching friends only

function displaySuggestions() {

    const results = document.getElementById("results");
    const totalFriends = document.getElementById("totalFriends");
    const welcome = document.getElementById("welcome");

    if (!results || !totalFriends) {
        return;
    }

    const username = localStorage.getItem("username") || "Friend";

    // Get user's hobbies

    let userInterests = [];

    try {
        userInterests = JSON.parse(
            localStorage.getItem("interests") || "[]"
        );
    } catch (error) {
        userInterests = [];
    }

    // Convert hobbies to lowercase

    userInterests = userInterests
        .map(item => String(item).trim().toLowerCase())
        .filter(item => item !== "");

    welcome.textContent =
        "Welcome " + username + "! Here are people who share your hobbies.";

    // Calculate matching hobbies

    let matchingFriends = friends.map(friend => {

        const matchingInterests = friend.interests.filter(
            hobby => userInterests.includes(hobby.toLowerCase())
        );

        return {
            ...friend,
            matchingInterests: matchingInterests,
            matchingCount: matchingInterests.length
        };

    });

    // IMPORTANT: Remove people with zero matching hobbies

    matchingFriends = matchingFriends.filter(
        friend => friend.matchingCount > 0
    );

    // Sort by highest matching hobbies

    matchingFriends.sort(
        (a, b) => b.matchingCount - a.matchingCount
    );

    // Update total matching friends

    totalFriends.textContent = matchingFriends.length;

    results.innerHTML = "";

    // No matching friends message

    if (matchingFriends.length === 0) {

        results.innerHTML = `
            <div class="empty-message">
                <h2>😔 No Matching Friends Found!</h2>
                <p>
                    Nobody has the hobbies you entered.
                    Try entering different hobbies.
                </p>
            </div>
        `;

        return;
    }

    // Display only matching friends

    const addedFriends = getAddedFriends();

    matchingFriends.forEach((friend, index) => {

        const isAdded = addedFriends.some(
            item => item.name === friend.name
        );

        const card = document.createElement("div");
        card.className = "friend";

        const avatar = document.createElement("div");
        avatar.className = "avatar";
        avatar.textContent = emojis[index % emojis.length];

        const name = document.createElement("h3");
        name.textContent = friend.name;

        const description = document.createElement("p");
        description.textContent = "Hobbies:";

        const tags = document.createElement("div");
        tags.className = "interest-tags";

        // Show all hobbies of this matching friend

        friend.interests.forEach(hobby => {

            const tag = document.createElement("span");
            tag.textContent = hobby;

            if (friend.matchingInterests.includes(hobby)) {
                tag.style.background = "#d8f8e5";
                tag.style.color = "#168b56";
            }

            tags.appendChild(tag);
        });

        const score = document.createElement("p");
        score.className = "match-score";

        score.textContent =
            friend.matchingCount + " matching hobbies";

        const button = document.createElement("button");

        if (isAdded) {
            button.textContent = "✓ Added - Click to Remove";
            button.className = "remove-btn";
        } else {
            button.textContent = "+ Add Friend";
        }

        button.addEventListener("click", function () {
            toggleFriend(friend.name);
        });

        card.appendChild(avatar);
        card.appendChild(name);
        card.appendChild(description);
        card.appendChild(tags);
        card.appendChild(score);
        card.appendChild(button);

        results.appendChild(card);

    });
}

// Load suggestions

displaySuggestions();
