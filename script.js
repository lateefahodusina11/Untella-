
let authMode = "signup";
let currentUser = localStorage.getItem("untella_user") || "";

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const page = document.getElementById(pageId);
  if (page) page.classList.add("active");

  document.getElementById("navigation").classList.remove("open");

  if (pageId === "dashboard") loadDashboard();
}

function toggleMenu() {
  document.getElementById("navigation").classList.toggle("open");
}

function setAuthMode(mode) {
  authMode = mode;

  document.getElementById("signup-tab").classList.toggle("active", mode === "signup");
  document.getElementById("login-tab").classList.toggle("active", mode === "login");

  document.getElementById("auth-heading").textContent =
    mode === "signup" ? "Create your account" : "Welcome back";

  document.getElementById("auth-submit").textContent =
    mode === "signup" ? "Create account →" : "Continue →";

  document.getElementById("password-area").style.display =
    mode === "signup" ? "block" : "none";

  document.getElementById("password").required = mode === "signup";
  document.getElementById("auth-message").textContent = "";
}

document.getElementById("auth-form").addEventListener("submit", function(event) {
  event.preventDefault();

  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    document.getElementById("auth-message").textContent =
      "Use 3–20 letters, numbers or underscores for your username.";
    return;
  }

  if (authMode === "signup" && password.length < 6) {
    document.getElementById("auth-message").textContent =
      "Please enter at least 6 characters.";
    return;
  }

  if (authMode === "signup") {
    const profiles = JSON.parse(localStorage.getItem("untella_profiles") || "{}");

    if (profiles[username.toLowerCase()]) {
      document.getElementById("auth-message").textContent =
        "That username is already taken on this browser.";
      return;
    }

    profiles[username.toLowerCase()] = {
      username: username,
      bio: "",
      messages: [],
      answers: []
    };

    localStorage.setItem("untella_profiles", JSON.stringify(profiles));
  } else {
    const profiles = JSON.parse(localStorage.getItem("untella_profiles") || "{}");

    if (!profiles[username.toLowerCase()]) {
      document.getElementById("auth-message").textContent =
        "No local account with that username was found.";
      return;
    }
  }

  currentUser = username.toLowerCase();
  localStorage.setItem("untella_user", currentUser);
  showPage("dashboard");
});

function getProfiles() {
  return JSON.parse(localStorage.getItem("untella_profiles") || "{}");
}

function saveProfiles(profiles) {
  localStorage.setItem("untella_profiles", JSON.stringify(profiles));
}

function loadDashboard() {
  const profiles = getProfiles();
  const profile = profiles[currentUser];

  if (!profile) {
    showPage("auth");
    return;
  }

  document.getElementById("welcome-name").textContent = profile.username;
  document.getElementById("personal-link").textContent =
    window.location.origin + window.location.pathname + "#ask=" + profile.username;

  document.getElementById("bio").value = profile.bio || "";
  document.getElementById("message-count").textContent = profile.messages.length;

  const inbox = document.getElementById("inbox-list");
  inbox.innerHTML = "";

  if (profile.messages.length === 0) {
    inbox.innerHTML = `
      <div class="empty-state">
        <span>✉</span>
        <h3>Your inbox is waiting.</h3>
        <p>Messages sent to your personal link will appear here.</p>
      </div>`;
  } else {
    profile.messages.forEach((message, index) => {
      const item = document.createElement("div");
      item.className = "message-item";

      const content = document.createElement("p");
      content.textContent = message.text;

      const actions = document.createElement("div");
      actions.className = "message-actions";

      const reply = document.createElement("button");
      reply.textContent = "Answer";
      reply.onclick = () => answerMessage(index);

      const remove = document.createElement("button");
      remove.textContent = "Delete";
      remove.onclick = () => deleteMessage(index);

      actions.append(reply, remove);
      item.append(content, actions);
      inbox.appendChild(item);
    });
  }

  const published = document.getElementById("published-list");
  published.innerHTML = "";

  if (!profile.answers.length) {
    published.innerHTML = '<p class="muted">You haven’t published any answers yet.</p>';
  } else {
    profile.answers.forEach(answer => {
      const item = document.createElement("div");
      item.className = "published-item";
      item.textContent = answer;
      published.appendChild(item);
    });
  }
}

function copyLink() {
  const link = document.getElementById("personal-link").textContent;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link)
      .then(() => alert("Your link has been copied."));
  } else {
    alert("Copy this link: " + link);
  }
}

function saveBio() {
  const profiles = getProfiles();
  profiles[currentUser].bio = document.getElementById("bio").value.trim();
  saveProfiles(profiles);
  alert("Your profile has been saved on this browser.");
}

function answerMessage(index) {
  const profiles = getProfiles();
  const profile = profiles[currentUser];
  const answer = prompt("Write your answer:");

  if (!answer || !answer.trim()) return;

  const publish = confirm("Would you like to publish this answer publicly?");

  if (publish) {
    profile.answers.push(answer.trim());
  }

  profile.messages.splice(index, 1);
  saveProfiles(profiles);
  loadDashboard();
}

function deleteMessage(index) {
  if (!confirm("Delete this message?")) return;

  const profiles = getProfiles();
  profiles[currentUser].messages.splice(index, 1);
  saveProfiles(profiles);
  loadDashboard();
}

function logout() {
  localStorage.removeItem("untella_user");
  currentUser = "";
  showPage("home");
}

function openPublicProfile(username) {
  const profiles = getProfiles();
  const profile = profiles[username.toLowerCase()];

  if (!profile) {
    showPage("home");
    return;
  }

  document.getElementById("public-name").textContent = profile.username;
  document.getElementById("public-bio").textContent =
    profile.bio || "Send an anonymous question or message.";

  document.getElementById("message-form").dataset.username = username.toLowerCase();

  const answers = document.getElementById("public-answers");
  answers.innerHTML = "";

  profile.answers.forEach(answer => {
    const item = document.createElement("div");
    item.className = "published-item";
    item.textContent = answer;
    answers.appendChild(item);
  });

  showPage("public-profile");
}

document.getElementById("message-form").addEventListener("submit", function(event) {
  event.preventDefault();

  const username = this.dataset.username;
  const message = document.getElementById("anonymous-message").value.trim();

  if (!message) return;

  const profiles = getProfiles();

  if (!profiles[username]) return;

  profiles[username].messages.push({ text: message });
  saveProfiles(profiles);

  document.getElementById("anonymous-message").value = "";
  document.getElementById("send-message").textContent =
    "Your message has been added in this browser.";
});

function checkPublicLink() {
  const match = window.location.hash.match(/^#ask=(.+)$/);

  if (match) {
    openPublicProfile(decodeURIComponent(match[1]));
  }
}

checkPublicLink();

if (currentUser && !window.location.hash.startsWith("#ask=")) {
  showPage("dashboard");
}
