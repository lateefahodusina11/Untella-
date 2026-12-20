
const SUPABASE_URL = "https://obwrjckguznmyuoefaiu.supabase.co";
const SUPABASE_KEY = "sb_publishable_jcz3JIgwoB-9wIHx4QHD1w_91bEkIFJw";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let authMode = "signup";
let currentUser = null;
let currentProfile = null;

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const page = document.getElementById(pageId);
  if (page) page.classList.add("active");

  document.getElementById("navigation")?.classList.remove("open");

  if (pageId === "dashboard") loadDashboard();
}

function toggleMenu() {
  document.getElementById("navigation")?.classList.toggle("open");
}

function showMessage(message) {
  const box = document.getElementById("auth-message");
  if (box) box.textContent = message;
}

function setAuthMode(mode) {
  authMode = mode;

  document.getElementById("signup-tab")?.classList.toggle("active", mode === "signup");
  document.getElementById("login-tab")?.classList.toggle("active", mode === "login");

  document.getElementById("auth-heading").textContent =
    mode === "signup" ? "Create your account" : "Welcome back";

  document.getElementById("auth-submit").textContent =
    mode === "signup" ? "Create account →" : "Continue →";

  document.getElementById("username-area").style.display =
    mode === "signup" ? "block" : "none";

  document.getElementById("password").autocomplete =
    mode === "signup" ? "new-password" : "current-password";

  showMessage("");
}

async function loadProfile() {
  if (!currentUser) return null;

  const { data, error } = await db
    .from("profiles")
    .select("id, username, bio")
    .eq("id", currentUser.id)
    .single();

  if (error) {
    console.error(error);
    return null;
  }

  currentProfile = data;
  return data;
}

document.getElementById("auth-form").addEventListener("submit", async event => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const username = document.getElementById("username").value.trim().toLowerCase();

  if (authMode === "signup" && !/^[a-z0-9_]{3,25}$/.test(username)) {
    showMessage("Use 3–25 lowercase letters, numbers or underscores.");
    return;
  }

  const button = document.getElementById("auth-submit");
  button.disabled = true;
  showMessage("Please wait...");

  try {
    if (authMode === "signup") {
      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: {
          data: { username },
          emailRedirectTo: window.location.origin
        }
      });

      if (error) throw error;

      if (data.session) {
        currentUser = data.session.user;
        await finishLogin();
      } else {
        showMessage("Account created! Check your email to confirm your address, then log in.");
      }
    } else {
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      currentUser = data.user;
      await finishLogin();
    }
  } catch (error) {
    showMessage(error.message || "Something went wrong. Please try again.");
  } finally {
    button.disabled = false;
  }
});

async function finishLogin() {
  const profile = await loadProfile();

  if (!profile) {
    showMessage("Your profile is still being prepared. Please try again shortly.");
    return;
  }

  showPage("dashboard");
}

async function loadDashboard() {
  if (!currentUser) {
    showPage("auth");
    return;
  }

  const profile = await loadProfile();
  if (!profile) return;

  document.getElementById("welcome-name").textContent = profile.username;
  document.getElementById("personal-link").textContent =
    window.location.origin + window.location.pathname + "#ask=" + profile.username;

  document.getElementById("bio").value = profile.bio || "";

  const { data: messages, error } = await db
    .from("messages")
    .select("id, message_text, created_at, is_answered")
    .eq("recipient_id", currentUser.id)
    .eq("is_deleted", false)
    .eq("is_answered", false)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    return;
  }

  document.getElementById("message-count").textContent = messages.length;

  const inbox = document.getElementById("inbox-list");
  inbox.innerHTML = "";

  if (!messages.length) {
    inbox.innerHTML = `
      <div class="empty-state">
        <span>✉</span>
        <h3>Your inbox is waiting.</h3>
        <p>Messages sent to your personal link will appear here.</p>
      </div>`;
  }

  messages.forEach(message => {
    const item = document.createElement("div");
    item.className = "message-item";

    const content = document.createElement("p");
    content.textContent = message.message_text;

    const actions = document.createElement("div");
    actions.className = "message-actions";

    const answer = document.createElement("button");
    answer.textContent = "Answer";
    answer.onclick = () => answerMessage(message.id);

    const remove = document.createElement("button");
    remove.textContent = "Delete";
    remove.onclick = () => deleteMessage(message.id);

    actions.append(answer, remove);
    item.append(content, actions);
    inbox.appendChild(item);
  });

  const { data: answers, error: answersError } = await db
    .from("published_answers")
    .select("answer_text")
    .eq("recipient_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (answersError) {
    console.error(answersError);
    return;
  }

  const published = document.getElementById("published-list");
  published.innerHTML = "";

  if (!answers.length) {
    published.innerHTML = '<p class="muted">You haven’t published any answers yet.</p>';
  } else {
    answers.forEach(answer => {
      const item = document.createElement("div");
      item.className = "published-item";
      item.textContent = answer.answer_text;
      published.appendChild(item);
    });
  }
}

async function copyLink() {
  const link = document.getElementById("personal-link").textContent;

  try {
    await navigator.clipboard.writeText(link);
    alert("Your link has been copied.");
  } catch {
    alert("Copy this link: " + link);
  }
}

async function saveBio() {
  if (!currentUser) return;

  const bio = document.getElementById("bio").value.trim();

  const { error } = await db
    .from("profiles")
    .update({ bio })
    .eq("id", currentUser.id);

  if (error) {
    alert(error.message);
    return;
  }

  alert("Your profile has been saved.");
}

async function answerMessage(messageId) {
  const answer = prompt("Write your answer:");
  if (!answer || !answer.trim()) return;

  const publish = confirm("Would you like to publish this answer publicly?");

  if (publish) {
    const { error: publishError } = await db
      .from("published_answers")
      .insert({
        message_id: messageId,
        recipient_id: currentUser.id,
        answer_text: answer.trim()
      });

    if (publishError) {
      alert(publishError.message);
      return;
    }
  }

  const { error } = await db
    .from("messages")
    .update({ is_answered: true })
    .eq("id", messageId)
    .eq("recipient_id", currentUser.id);

  if (error) {
    alert(error.message);
    return;
  }

  await loadDashboard();
}

async function deleteMessage(messageId) {
  if (!confirm("Delete this message from your inbox?")) return;

  const { error } = await db
    .from("messages")
    .update({ is_deleted: true })
    .eq("id", messageId)
    .eq("recipient_id", currentUser.id);

  if (error) {
    alert(error.message);
    return;
  }

  await loadDashboard();
}

async function logout() {
  await db.auth.signOut();
  currentUser = null;
  currentProfile = null;
  showPage("home");
}

async function openPublicProfile(username) {
  const { data: profile, error } = await db
    .from("profiles")
    .select("username, bio")
    .eq("username", username.toLowerCase())
    .single();

  if (error || !profile) {
    showPage("home");
    return;
  }

  document.getElementById("public-name").textContent = profile.username;
  document.getElementById("public-bio").textContent =
    profile.bio || "Send an anonymous question or message.";

  const { data: answers } = await db
    .from("published_answers")
    .select("answer_text")
    .eq("recipient_id", profile.id)
    .order("created_at", { ascending: false });

  const list = document.getElementById("public-answers");
  list.innerHTML = "";

  (answers || []).forEach(answer => {
    const item = document.createElement("div");
    item.className = "published-item";
    item.textContent = answer.answer_text;
    list.appendChild(item);
  });

  showPage("public-profile");
}

document.getElementById("message-form").addEventListener("submit", event => {
  event.preventDefault();
  alert("Anonymous message sending is not enabled yet. We're adding its security protection first.");
});

async function checkPublicLink() {
  const match = window.location.hash.match(/^#ask=(.+)$/);

  if (match) {
    await openPublicProfile(decodeURIComponent(match[1]));
  }
}

async function startApp() {
  const { data } = await db.auth.getSession();
  currentUser = data.session?.user || null;

  db.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
  });

  await checkPublicLink();

  if (currentUser && !window.location.hash.startsWith("#ask=")) {
    await finishLogin();
  }
}

startApp();
