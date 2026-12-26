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

// Display all added friends

function displayAddedFriends() {
    const addedResults = document.getElementById("addedResults");
    const totalAdded = document.getElementById("totalAdded");

    if (!addedResults || !totalAdded) {
        return;
    }

    const addedFriends = getAddedFriends();

    totalAdded.textContent = addedFriends.length;
    addedResults.innerHTML = "";

    if (addedFriends.length === 0) {
        addedResults.innerHTML = `
            <div class="empty-message">
                <h2>👥 No Friends Added Yet!</h2>
                <p>Go to Suggested Friends and click Add Friend.</p>
            </div>
        `;
        return;
    }

    const emojis = ["👨🏻", "👩🏻", "👨🏽", "👩🏽", "🧑🏻", "👩🏼"];

    addedFriends.forEach((friend, index) => {
        const card = document.createElement("div");
        card.className = "friend";

        const avatar = document.createElement("div");
        avatar.className = "avatar";
        avatar.textContent = emojis[index % emojis.length];

        const name = document.createElement("h3");
        name.textContent = friend.name;

        const description = document.createElement("p");
        description.textContent = "Interests:";

        const tags = document.createElement("div");
        tags.className = "interest-tags";

        (friend.interests || []).forEach(interest => {
            const tag = document.createElement("span");
            tag.textContent = interest;
            tags.appendChild(tag);
        });

        const status = document.createElement("p");
        status.className = "match-score";
        status.textContent = "✓ Added Friend";

        const button = document.createElement("button");
        button.className = "remove-btn";
        button.textContent = "Remove Friend";

        button.addEventListener("click", function () {
            removeFriend(friend.name);
        });

        card.appendChild(avatar);
        card.appendChild(name);
        card.appendChild(description);
        card.appendChild(tags);
        card.appendChild(status);
        card.appendChild(button);

        addedResults.appendChild(card);
    });
}

// Remove a friend

function removeFriend(name) {
    let addedFriends = getAddedFriends();

    addedFriends = addedFriends.filter(
        friend => friend.name !== name
    );

    localStorage.setItem(
        "addedFriends",
        JSON.stringify(addedFriends)
    );

    displayAddedFriends();
}

// Load the page

displayAddedFriends();