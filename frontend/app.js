// Home, Suggestions and Connections
const $ = id => document.getElementById(id);
const loaders = {};      // what to load when a tab opens
let me = null;           // the chosen member; nothing is unlocked without one

async function api(path, options) {
  const response = await fetch("/api" + path, options);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(typeof body.detail === "string" ? body.detail : "Request failed");
  }
  return body;
}

const send = (path, method, data) => api(path, {
  method: method,
  headers: { "Content-Type": "application/json" },
  body: data && JSON.stringify(data)
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function toast(message) {
  $("toast").textContent = message;
  $("toast").className = "show";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("toast").className = ""), 2500);
}

const run = task => task().catch(error => toast(error.message));

function card(person, line, tags, label, style, action) {
  const box = element("div", "card");
  const tagBox = element("div", "tags");
  tags.forEach(tag => tagBox.appendChild(element("span", "tag", tag)));
  const button = element("button", style, label);
  button.addEventListener("click", () => {
    button.disabled = true;
    run(action).finally(() => (button.disabled = false));
  });
  box.append(element("div", "avatar", person.name[0].toUpperCase()),
             element("h3", "", person.name), element("p", "", line), tagBox, button);
  return box;
}

// These pages work without choosing a name; the others need a member.
const OPEN_PAGES = ["home", "benchmarks", "process"];

function showTab(name) {
  if (!OPEN_PAGES.includes(name) && !me) return;
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === name));
  document.querySelectorAll("#tabs button").forEach(b =>
    b.classList.toggle("active", b.dataset.tab === name));
  // The Home link is only needed when you are not already on the home page.
  document.querySelector('#tabs [data-tab="home"]').hidden = name === "home";
  window.scrollTo(0, 0);
  if (loaders[name]) run(loaders[name]);
}

document.querySelectorAll("#tabs button").forEach(button =>
  button.addEventListener("click", () => showTab(button.dataset.tab)));
$("brand").addEventListener("click", () => showTab("home"));
document.querySelectorAll("[data-go]").forEach(box =>
  box.addEventListener("click", () => showTab(box.dataset.go)));

// ---------- Home ----------
let matches = [];
const MAX_NAMES = 8;   // names shown on the home page at once

async function loadMembers() {
  const typed = $("nameSearch").value.trim();
  const found = await api(`/members?q=${encodeURIComponent(typed)}`);
  if (typed !== $("nameSearch").value.trim()) return;   // typed more since
  matches = found;

  $("memberHint").textContent = found.length
    ? "Here are some of our members. Select your name to continue."
    : "No match yet. Type your full name above to create a profile.";

  $("members").replaceChildren(...found.slice(0, MAX_NAMES).map(person => {
    const button = element("button", "", person.name);
    button.appendChild(element("small", "", `Friends: ${person.friend_count}`));
    button.addEventListener("click", () => run(() => enter(person.name)));
    return button;
  }));

  const exact = found.some(p => p.name.toLowerCase() === typed.toLowerCase());
  $("createProfile").hidden = exact || typed.length < 2;
  $("createProfile").textContent = `Create a new profile for "${typed}"`;
}

async function enter(name) {
  me = await send("/users", "POST", { name: name });
  document.querySelectorAll("#tabs [data-member]").forEach(b => (b.hidden = false));
  const change = element("button", "", "Switch");
  change.addEventListener("click", () => location.reload());
  $("who").replaceChildren(element("b", "", me.name), change);
  showTab("suggestions");
}

$("nameSearch").addEventListener("input", () => run(loadMembers));
$("nameSearch").addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  const typed = $("nameSearch").value.trim();
  const exact = matches.find(p => p.name.toLowerCase() === typed.toLowerCase());
  if (exact) run(() => enter(exact.name));
});
$("createProfile").addEventListener("click", () => run(() => enter($("nameSearch").value)));
run(loadMembers);

// ---------- Suggestions ----------
async function addFriend(person) {
  await send("/friendships", "POST", { user_id: me.id, friend_id: person.id });
  toast(`${person.name} is now your friend`);
}

loaders.suggestions = async function showSuggestions() {
  const list = await api(`/users/${me.id}/recommendations?limit=12`);
  $("suggestSummary").textContent = list.length
    ? "Ranked by the number of friends you have in common."
    : "No suggestions yet. Add a few friends first.";

  const cards = list.map((person, index) => {
    const shown = person.mutual_friends.slice(0, 4);
    if (person.mutual_friends.length > 4) shown.push(`+${person.mutual_friends.length - 4} more`);
    return card(person, `#${index + 1} - ${person.mutual_count} mutual friend(s)`, shown,
      "+ Add friend", "primary", async () => {
        await addFriend(person);
        await showSuggestions();
      });
  });
  if (!list.length) {
    const button = element("button", "primary", "Go to Connections");
    button.addEventListener("click", () => showTab("connections"));
    cards.push(button);
  }
  $("suggestList").replaceChildren(...cards);
};

// ---------- Connections ----------
let friendIds = new Set();

loaders.connections = async function showConnections() {
  const user = await api(`/users/${me.id}`);
  friendIds = new Set(user.friends.map(f => f.id));
  $("connectSummary").textContent = `You have ${user.friends.length} direct friend(s).`;
  $("friendSearch").value = "";
  $("friendMatches").replaceChildren();
  $("friendList").replaceChildren(...user.friends.map(friend =>
    card(friend, "Direct friend", [], "Remove", "danger", async () => {
      await send(`/friendships/${me.id}/${friend.id}`, "DELETE");
      toast(`${friend.name} was removed`);
      await showConnections();
    })));
};

async function searchFriends() {
  const typed = $("friendSearch").value.trim();
  const found = typed.length < 2 ? [] : await api(`/members?q=${encodeURIComponent(typed)}`);
  if (typed !== $("friendSearch").value.trim()) return;
  const others = found.filter(p => p.id !== me.id && !friendIds.has(p.id));
  const cards = others.map(person =>
    card(person, `Friends: ${person.friend_count}`, [], "+ Add friend", "primary", async () => {
      await addFriend(person);
      await loaders.connections();
    }));
  if (typed.length >= 2 && !cards.length) cards.push(element("p", "", "No new member found."));
  $("friendMatches").replaceChildren(...cards);
}

$("friendSearch").addEventListener("input", () => run(searchFriends));