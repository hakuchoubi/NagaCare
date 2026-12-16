// NagaCare Client-Side Application (Gmail Session, Diary + Merriam-Webster, Geolocation Weather)

const STORAGE_KEYS = {
  USER: "nagacare_active_gmail",
  MW_KEY: "nagacare_mw_api_key",
  entriesForUser(email) {
    return `nagacare_entries_${(email || "guest").toLowerCase()}`;
  }
};

const NAGA_CITY = {
  name: "Naga City, Camarines Sur",
  lat: 13.6218,
  lon: 123.1948,
  isDefault: true
};

const BUILT_IN_DICTIONARY = {
  resilience: {
    pos: "noun",
    def: "The capability to recover quickly from difficulties, strain, or change.",
    example: "“Community resilience shines through when neighbors support one another.”"
  },
  tranquil: {
    pos: "adjective",
    def: "Free from agitation or strong emotion; peaceful and calm.",
    example: "“Early morning in Naga felt tranquil before the daily rush began.”"
  },
  eloquent: {
    pos: "adjective",
    def: "Marked by forceful and fluent expression that moves or persuades readers.",
    example: "“Her diary entry captured the moment in clear, eloquent prose.”"
  },
  perseverance: {
    pos: "noun",
    def: "Continued effort to do or achieve something despite difficulties or delay.",
    example: "“Steady perseverance turns small daily notes into a meaningful habit.”"
  },
  serendipity: {
    pos: "noun",
    def: "Finding valuable or pleasant things by chance without actively searching.",
    example: "“Stumbling across a favorite old poem was a quiet serendipity.”"
  },
  lucid: {
    pos: "adjective",
    def: "Clear-headed, rational, and easy to understand.",
    example: "“Writing a short reflection each night helps keep my thoughts lucid.”"
  }
};

// DOM References
const els = {
  navUserBadge: document.getElementById("navUserBadge"),
  openLoginBtn: document.getElementById("openLoginBtn"),
  logoutBtn: document.getElementById("logoutBtn"),
  authStatusBanner: document.getElementById("authStatusBanner"),
  heroAccountLabel: document.getElementById("heroAccountLabel"),
  loginModal: document.getElementById("loginModal"),
  closeLoginBackdrop: document.getElementById("closeLoginBackdrop"),
  closeLoginBtn: document.getElementById("closeLoginBtn"),
  loginForm: document.getElementById("loginForm"),
  gmailInput: document.getElementById("gmailInput"),
  loginError: document.getElementById("loginError"),
  demoLoginBtn: document.getElementById("demoLoginBtn"),

  diaryAccountTitle: document.getElementById("diaryAccountTitle"),
  diarySyncInfo: document.getElementById("diarySyncInfo"),
  wordCountBadge: document.getElementById("wordCountBadge"),
  editingBanner: document.getElementById("editingBanner"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  diaryTitle: document.getElementById("diaryTitle"),
  diaryTextarea: document.getElementById("diaryTextarea"),
  saveEntryBtn: document.getElementById("saveEntryBtn"),
  clearEntryBtn: document.getElementById("clearEntryBtn"),
  diaryFeedback: document.getElementById("diaryFeedback"),
  savedEntriesList: document.getElementById("savedEntriesList"),

  mwExternalLink: document.getElementById("mwExternalLink"),
  dictForm: document.getElementById("dictForm"),
  dictInput: document.getElementById("dictInput"),
  dictWordTitle: document.getElementById("dictWordTitle"),
  dictPos: document.getElementById("dictPos"),
  dictDefinition: document.getElementById("dictDefinition"),
  dictExample: document.getElementById("dictExample"),
  insertWordBtn: document.getElementById("insertWordBtn"),
  mwApiKeyInput: document.getElementById("mwApiKeyInput"),
  saveApiKeyBtn: document.getElementById("saveApiKeyBtn"),
  apiKeyStatus: document.getElementById("apiKeyStatus"),

  locateWeatherBtn: document.getElementById("locateWeatherBtn"),
  nagaWeatherBtn: document.getElementById("nagaWeatherBtn"),
  weatherLocation: document.getElementById("weatherLocation"),
  weatherCondition: document.getElementById("weatherCondition"),
  weatherTemp: document.getElementById("weatherTemp"),
  weatherHumidity: document.getElementById("weatherHumidity"),
  weatherWind: document.getElementById("weatherWind"),
  weatherCoords: document.getElementById("weatherCoords"),
  weatherNote: document.getElementById("weatherNote")
};

let currentUser = localStorage.getItem(STORAGE_KEYS.USER) || null;
let editingEntryId = null;
let currentLookedUpWord = "resilience";

// --- Gmail Session Management ---
function openLoginModal() {
  els.loginError.classList.add("hidden");
  els.gmailInput.value = currentUser || "";
  els.loginModal.classList.remove("hidden");
  els.gmailInput.focus();
}

function closeLoginModal() {
  els.loginModal.classList.add("hidden");
}

function setLoggedInUser(email) {
  const normalized = email.trim().toLowerCase();
  if (!normalized.endsWith("@gmail.com")) {
    els.loginError.textContent = "Please enter a valid @gmail.com address.";
    els.loginError.classList.remove("hidden");
    return;
  }

  editingEntryId = null;
  currentUser = normalized;
  localStorage.setItem(STORAGE_KEYS.USER, currentUser);
  closeLoginModal();
  renderAuthState();
  syncEditModeUI();
  renderSavedEntries();
  showDiaryFeedback(`Signed in as ${currentUser}. Entries save to this account in your browser.`);
}

function signOutUser() {
  editingEntryId = null;
  currentUser = null;
  localStorage.removeItem(STORAGE_KEYS.USER);
  renderAuthState();
  syncEditModeUI();
  renderSavedEntries();
  showDiaryFeedback("Signed out. Switched back to Guest mode.");
}

function renderAuthState() {
  if (currentUser) {
    els.navUserBadge.textContent = currentUser;
    els.navUserBadge.classList.remove("hidden");
    els.logoutBtn.classList.remove("hidden");
    els.openLoginBtn.textContent = "Switch Gmail";
    els.heroAccountLabel.textContent = currentUser;
    els.diaryAccountTitle.textContent = "Diary for All";
    els.diarySyncInfo.textContent = `Linked to ${currentUser} (saved in browser storage)`;
    els.authStatusBanner.innerHTML = `Signed in as <strong>${escapeHtml(currentUser)}</strong> — your saved diary entries are grouped under this Gmail account.`;
  } else {
    els.navUserBadge.classList.add("hidden");
    els.logoutBtn.classList.add("hidden");
    els.openLoginBtn.textContent = "Sign in with Gmail";
    els.heroAccountLabel.textContent = "Guest (Local Only)";
    els.diaryAccountTitle.textContent = "Diary for All";
    els.diarySyncInfo.textContent = "Guest mode — sign in with Gmail to group saved entries by account";
    els.authStatusBanner.innerHTML = `Not signed in — entries stay in this browser until you sign in with a <code>@gmail.com</code> account.`;
  }
}

// --- Diary Storage, Editing, Deleting & Word Count ---
function updateWordCount() {
  const text = els.diaryTextarea.value.trim();
  const count = text ? text.split(/\s+/).length : 0;
  els.wordCountBadge.textContent = `${count} ${count === 1 ? "word" : "words"}`;
}

function showDiaryFeedback(msg) {
  els.diaryFeedback.textContent = msg;
}

function syncEditModeUI() {
  if (editingEntryId !== null) {
    els.editingBanner.classList.remove("hidden");
    els.saveEntryBtn.textContent = "Update Diary Entry";
  } else {
    els.editingBanner.classList.add("hidden");
    els.saveEntryBtn.textContent = "Save Diary Entry";
  }
}

function resetEditorDraft(message = "") {
  editingEntryId = null;
  els.diaryTitle.value = "";
  els.diaryTextarea.value = "";
  updateWordCount();
  syncEditModeUI();
  renderSavedEntries();
  if (message) {
    showDiaryFeedback(message);
  }
}

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.entriesForUser(currentUser));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistEntries(entries) {
  localStorage.setItem(STORAGE_KEYS.entriesForUser(currentUser), JSON.stringify(entries));
}

function saveDiaryEntry() {
  const content = els.diaryTextarea.value.trim();
  if (!content) {
    showDiaryFeedback("Please write something in your diary before saving.");
    return;
  }

  const title = els.diaryTitle.value.trim() || "Untitled Reflection";
  const entries = loadEntries();
  const nowLabel = new Date().toLocaleString();

  if (editingEntryId !== null) {
    const idx = entries.findIndex((item) => Number(item.id) === Number(editingEntryId));
    if (idx !== -1) {
      entries[idx] = {
        ...entries[idx],
        title,
        content,
        account: currentUser || "Guest",
        updatedAt: nowLabel,
        savedAt: `${nowLabel} (edited)`
      };
      persistEntries(entries);
      editingEntryId = null;
      syncEditModeUI();
      renderSavedEntries();
      showDiaryFeedback(`Updated "${title}" under ${currentUser || "Guest"}.`);
      return;
    }
    editingEntryId = null;
    syncEditModeUI();
  }

  entries.unshift({
    id: Date.now(),
    title,
    content,
    account: currentUser || "Guest",
    savedAt: nowLabel
  });

  persistEntries(entries);
  renderSavedEntries();
  showDiaryFeedback(`Saved "${title}" under ${currentUser || "Guest"}.`);
}

function startEditingEntry(id) {
  const found = loadEntries().find((item) => Number(item.id) === Number(id));
  if (!found) return;

  editingEntryId = found.id;
  els.diaryTitle.value = found.title;
  els.diaryTextarea.value = found.content;
  updateWordCount();
  syncEditModeUI();
  renderSavedEntries();
  els.diaryTextarea.focus();
  els.diaryTextarea.scrollIntoView({ behavior: "smooth", block: "center" });
  showDiaryFeedback(`Editing "${found.title}". Click "Update Diary Entry" when done.`);
}

function deleteEntry(id) {
  const entries = loadEntries();
  const target = entries.find((item) => Number(item.id) === Number(id));
  if (!target) return;

  const confirmed = window.confirm(`Delete entry "${target.title}"? This cannot be undone.`);
  if (!confirmed) return;

  const remaining = entries.filter((item) => Number(item.id) !== Number(id));
  persistEntries(remaining);

  if (Number(editingEntryId) === Number(id)) {
    editingEntryId = null;
    els.diaryTitle.value = "";
    els.diaryTextarea.value = "";
    updateWordCount();
    syncEditModeUI();
  }

  renderSavedEntries();
  showDiaryFeedback(`Deleted "${target.title}".`);
}

function renderSavedEntries() {
  const entries = loadEntries();
  if (!entries.length) {
    els.savedEntriesList.innerHTML = `<li class="muted">No saved entries yet for ${escapeHtml(currentUser || "Guest")}.</li>`;
    return;
  }

  els.savedEntriesList.innerHTML = entries
    .map((item) => {
      const isEditing = Number(item.id) === Number(editingEntryId);
      const preview = item.content.replace(/\s+/g, " ").slice(0, 75);
      const ellipsis = item.content.trim().length > 75 ? "…" : "";
      return `
        <li class="entry-item ${isEditing ? "is-editing" : ""}" data-id="${item.id}">
          <div>
            <span class="entry-item-title">${escapeHtml(item.title)}</span>
            <span class="entry-item-meta">${escapeHtml(item.savedAt)} · ${escapeHtml(preview)}${ellipsis}</span>
          </div>
          <div class="entry-actions">
            <button type="button" class="btn btn-outline btn-sm edit-entry-btn" data-id="${item.id}">Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm delete-entry-btn" data-id="${item.id}">Delete</button>
          </div>
        </li>`;
    })
    .join("");
}

function handleEntryListClick(e) {
  const editBtn = e.target.closest(".edit-entry-btn");
  if (editBtn) {
    startEditingEntry(editBtn.dataset.id);
    return;
  }

  const deleteBtn = e.target.closest(".delete-entry-btn");
  if (deleteBtn) {
    deleteEntry(deleteBtn.dataset.id);
  }
}

// --- Merriam-Webster Lookup ---
function cleanMerriamText(str = "") {
  return str
    .replace(/\{bc\}/g, ": ")
    .replace(/\{(?:it|ldquo|rdquo|b|sup|sub|inf)\}/g, "")
    .replace(/\{\/(?:it|ldquo|rdquo|b|sup|sub|inf)\}/g, "")
    .replace(/\{[a-z_]+:([^}]*)\}/g, "$1")
    .trim();
}

async function lookupWord(rawWord) {
  const word = (rawWord || "").trim().toLowerCase().replace(/[^a-z-]/g, "");
  if (!word) return;

  currentLookedUpWord = word;
  els.dictInput.value = word;
  els.mwExternalLink.href = `https://www.merriam-webster.com/dictionary/${encodeURIComponent(word)}`;

  const apiKey = (localStorage.getItem(STORAGE_KEYS.MW_KEY) || "").trim();
  if (apiKey) {
    els.dictWordTitle.textContent = word;
    els.dictPos.textContent = "loading";
    els.dictDefinition.textContent = "Fetching definition from Merriam-Webster Collegiate API...";
    els.dictExample.textContent = "";

    try {
      const res = await fetch(
        `https://www.dictionaryapi.com/api/v3/references/collegiate/json/${encodeURIComponent(word)}?key=${encodeURIComponent(apiKey)}`
      );
      const data = await res.json();

      if (Array.isArray(data) && data.length && typeof data[0] === "object") {
        const entry = data[0];
        const defText = cleanMerriamText(entry.shortdef?.[0] || "Definition available on Merriam-Webster.");
        const quoteObj = entry.def?.[0]?.sseq?.flat(3)?.find((item) => item && typeof item === "object" && item.dt);
        const rawQuote = quoteObj?.dt?.find((d) => Array.isArray(d) && d[0] === "vis")?.[1]?.[0]?.t;
        const exampleText = rawQuote ? `“${cleanMerriamText(rawQuote)}”` : `View full usage on Merriam-Webster.`;

        renderDefinition(word, entry.fl || "word", defText, exampleText);
        return;
      }
    } catch {
      // Fall back to built-in or generic Merriam-Webster link prompt
    }
  }

  if (BUILT_IN_DICTIONARY[word]) {
    const item = BUILT_IN_DICTIONARY[word];
    renderDefinition(word, item.pos, item.def, item.example);
  } else {
    renderDefinition(
      word,
      "dictionary",
      `Ready to look up "${word}" on Merriam-Webster. Click MW.com ↗ to open the full dictionary entry.`,
      `Tip: Try inserting "${word}" into your diary entry below.`
    );
  }
}

function renderDefinition(word, pos, def, example) {
  els.dictWordTitle.textContent = word;
  els.dictPos.textContent = pos;
  els.dictDefinition.textContent = def;
  els.dictExample.textContent = example;
}

function insertWordIntoDiary() {
  const word = currentLookedUpWord;
  if (!word) return;
  const current = els.diaryTextarea.value;
  const separator = current && !/\s$/.test(current) ? " " : "";
  els.diaryTextarea.value = `${current}${separator}${word}`;
  updateWordCount();
  els.diaryTextarea.focus();
  showDiaryFeedback(`Inserted "${word}" into your diary entry.`);
}

function handleDiaryDoubleClick() {
  const selection = window.getSelection ? window.getSelection().toString().trim() : "";
  if (selection) {
    lookupWord(selection);
    return;
  }

  const start = els.diaryTextarea.selectionStart;
  const end = els.diaryTextarea.selectionEnd;
  if (typeof start === "number" && typeof end === "number" && end > start) {
    lookupWord(els.diaryTextarea.value.slice(start, end));
  }
}

// --- Geolocation & Weather (Open-Meteo) ---
function weatherCodeToText(code) {
  const map = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Foggy",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    80: "Rain showers",
    81: "Moderate rain showers",
    95: "Thunderstorm"
  };
  return map[code] || "Variable conditions";
}

async function fetchWeather(lat, lon, label, isFallback = false) {
  els.weatherLocation.textContent = label;
  els.weatherCondition.textContent = "Updating forecast...";
  els.weatherCoords.textContent = `${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)}`;

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`;
    const res = await fetch(url);
    const data = await res.json();
    const cur = data.current;

    if (cur) {
      els.weatherTemp.textContent = `${Math.round(cur.temperature_2m)}°C`;
      els.weatherHumidity.textContent = `${cur.relative_humidity_2m}%`;
      els.weatherWind.textContent = `${Math.round(cur.wind_speed_10m)} km/h`;
      els.weatherCondition.textContent = weatherCodeToText(cur.weather_code);
      els.weatherNote.textContent = isFallback
        ? "Showing Naga City forecast (default or location permission not granted)."
        : "Live weather fetched using your device's current coordinates.";
    }
  } catch {
    els.weatherCondition.textContent = "Unable to reach weather service right now.";
    els.weatherNote.textContent = "Check your internet connection and try again.";
  }
}

function requestDeviceLocation() {
  if (!navigator.geolocation) {
    fetchWeather(NAGA_CITY.lat, NAGA_CITY.lon, NAGA_CITY.name, true);
    return;
  }

  els.weatherCondition.textContent = "Requesting your location...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      fetchWeather(pos.coords.latitude, pos.coords.longitude, "Your Current Location", false);
    },
    () => {
      fetchWeather(NAGA_CITY.lat, NAGA_CITY.lon, NAGA_CITY.name, true);
    },
    { timeout: 8000 }
  );
}

// --- Utilities & Event Wiring ---
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function init() {
  renderAuthState();
  syncEditModeUI();
  renderSavedEntries();
  updateWordCount();
  lookupWord("resilience");

  const savedKey = localStorage.getItem(STORAGE_KEYS.MW_KEY) || "";
  if (savedKey) {
    els.mwApiKeyInput.value = savedKey;
    els.apiKeyStatus.textContent = "Saved Merriam-Webster API key active.";
  }

  fetchWeather(NAGA_CITY.lat, NAGA_CITY.lon, NAGA_CITY.name, true);
  requestDeviceLocation();

  // Auth events
  els.openLoginBtn.addEventListener("click", openLoginModal);
  els.closeLoginBtn.addEventListener("click", closeLoginModal);
  els.closeLoginBackdrop.addEventListener("click", closeLoginModal);
  els.logoutBtn.addEventListener("click", signOutUser);

  els.loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    setLoggedInUser(els.gmailInput.value);
  });

  els.demoLoginBtn.addEventListener("click", () => {
    setLoggedInUser("nagacare.user@gmail.com");
  });

  // Diary events
  els.diaryTextarea.addEventListener("input", updateWordCount);
  els.diaryTextarea.addEventListener("dblclick", handleDiaryDoubleClick);
  els.saveEntryBtn.addEventListener("click", saveDiaryEntry);
  els.cancelEditBtn.addEventListener("click", () => resetEditorDraft("Edit canceled."));
  els.clearEntryBtn.addEventListener("click", () => resetEditorDraft("Draft cleared."));
  els.savedEntriesList.addEventListener("click", handleEntryListClick);

  // Dictionary events
  els.dictForm.addEventListener("submit", (e) => {
    e.preventDefault();
    lookupWord(els.dictInput.value);
  });

  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => lookupWord(chip.dataset.word));
  });

  els.insertWordBtn.addEventListener("click", insertWordIntoDiary);

  els.saveApiKeyBtn.addEventListener("click", () => {
    const val = els.mwApiKeyInput.value.trim();
    if (val) {
      localStorage.setItem(STORAGE_KEYS.MW_KEY, val);
      els.apiKeyStatus.textContent = "API key saved to localStorage.";
    } else {
      localStorage.removeItem(STORAGE_KEYS.MW_KEY);
      els.apiKeyStatus.textContent = "API key cleared; using built-in + MW links.";
    }
  });

  // Weather events
  els.locateWeatherBtn.addEventListener("click", requestDeviceLocation);
  els.nagaWeatherBtn.addEventListener("click", () => {
    fetchWeather(NAGA_CITY.lat, NAGA_CITY.lon, NAGA_CITY.name, true);
  });
}

document.addEventListener("DOMContentLoaded", init);