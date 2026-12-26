function suggestFriends() {
    const username = document.getElementById("username").value.trim();
    const interestsText = document.getElementById("interests").value.trim();

    if (username === "" || interestsText === "") {
        alert("Please enter your name and interests!");
        return;
    }

    const interests = interestsText
        .split(",")
        .map(item => item.trim().toLowerCase())
        .filter(item => item !== "");

    if (interests.length === 0) {
        alert("Please enter at least one interest!");
        return;
    }

    localStorage.setItem("username", username);
    localStorage.setItem("interests", JSON.stringify(interests));

    window.location.href = "friends.html";
}