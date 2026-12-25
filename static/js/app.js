/* =========================================================
   Coffee Rating — Frontend Interaction & API Sync
   ========================================================= */

const COFFEE_META = {
  cappuccino: {
    image: "/static/images/cappuccino.jpg",
    note: "Bold espresso balanced with steamed milk and thick velvety foam.",
    icon: "☕",
  },
  latte: {
    image: "/static/images/latte.jpg",
    note: "Silky steamed milk poured smoothly over a rich espresso shot.",
    icon: "🥛",
  },
  espresso: {
    image: "/static/images/espresso.jpg",
    note: "Concentrated single-origin shot crowned with golden crema.",
    icon: "⚡",
  },
  mocha: {
    image: "/static/images/mocha.jpg",
    note: "Espresso meets luscious dark chocolate and a dusting of cocoa.",
    icon: "🍫",
  },
  americano: {
    image: "/static/images/americano.jpg",
    note: "Smooth, aromatic dark coffee brewed crisp over hot water.",
    icon: "🫖",
  },
  "cold coffee": {
    image: "/static/images/cold-coffee.jpg",
    note: "Chilled espresso swirled with creamy milk over crystal-clear ice.",
    icon: "🧊",
  },
};

const DEFAULT_META = {
  image: "/static/images/cappuccino.jpg",
  note: "Freshly brewed community favorite.",
  icon: "☕",
};

const coffeeGrid = document.getElementById("coffeeGrid");
const leaderboardList = document.getElementById("leaderboardList");
const loadError = document.getElementById("loadError");
const retryLoadBtn = document.getElementById("retryLoadBtn");
const toastEl = document.getElementById("toast");
const statTotalVotes = document.getElementById("statTotalVotes");
const statCoffeeCount = document.getElementById("statCoffeeCount");
const statLeader = document.getElementById("statLeader");
const statLeaderLabel = document.getElementById("statLeaderLabel");
const navToggle = document.getElementById("navToggle");
const navMenu = document.getElementById("navMenu");

let currentItems = [];
let hasAnimatedInitial = false;
let toastTimer = null;
let fetchSequence = 0;

// Track in-flight vote requests per coffee id so rapid clicks all submit
// and the button accurately reflects active network activity.
const pendingVotesById = new Map();

function getCoffeeMeta(name) {
  return COFFEE_META[String(name).trim().toLowerCase()] || DEFAULT_META;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function formatOrdinal(position) {
  if (position % 100 >= 11 && position % 100 <= 13) return `${position}th`;
  switch (position % 10) {
    case 1:
      return `${position}st`;
    case 2:
      return `${position}nd`;
    case 3:
      return `${position}rd`;
    default:
      return `${position}th`;
  }
}

function formatRankLabel(rank) {
  const ordinal = formatOrdinal(rank);
  if (rank === 1) return `🥇 ${ordinal}`;
  if (rank === 2) return `🥈 ${ordinal}`;
  if (rank === 3) return `🥉 ${ordinal}`;
  return ordinal;
}

function computeRankedItems(items) {
  // Sort defensively by votes DESC, id ASC (matching the server order)
  const sorted = [...items].sort(
    (a, b) => b.votes - a.votes || a.id - b.id
  );
  const maxVotes = sorted.length > 0 ? sorted[0].votes : 0;
  const totalVotes = sorted.reduce((sum, item) => sum + item.votes, 0);
  const leaderCount =
    maxVotes > 0 ? sorted.filter((item) => item.votes === maxVotes).length : 0;
  const isTie = leaderCount > 1;

  // Standard competition ranking (1, 1, 3, 4...) for accurate ties
  let currentRank = 1;
  const ranked = sorted.map((item, idx) => {
    if (idx > 0 && item.votes < sorted[idx - 1].votes) {
      currentRank = idx + 1;
    }
    const isLeader = maxVotes > 0 && item.votes === maxVotes;
    const share = totalVotes > 0 ? Math.round((item.votes / totalVotes) * 100) : 0;
    const barWidth = maxVotes > 0 ? Math.round((item.votes / maxVotes) * 100) : 0;

    return {
      ...item,
      rank: currentRank,
      isLeader,
      isJointLeader: isLeader && isTie,
      share,
      barWidth,
    };
  });

  return { ranked, maxVotes, totalVotes, leaderCount, isTie };
}

function showToast(message, type = "success") {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.className = `toast toast-${type}`;
  toastEl.hidden = false;
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function updateHeroStats({ ranked, maxVotes, totalVotes, leaderCount, isTie }) {
  statTotalVotes.textContent = totalVotes.toLocaleString();
  statCoffeeCount.textContent = String(ranked.length);

  if (maxVotes === 0 || ranked.length === 0) {
    statLeader.textContent = "Be the first!";
    statLeaderLabel.textContent = "Current Leader";
  } else if (isTie) {
    statLeader.textContent = `${leaderCount} Tied (${maxVotes})`;
    statLeaderLabel.textContent = "🏆 Joint Leader";
  } else {
    statLeader.textContent = ranked[0].name;
    statLeaderLabel.textContent = `🏆 Leader · ${maxVotes} votes`;
  }
}

function renderCoffeeCards(rankedData, bumpedId = null) {
  const { ranked } = rankedData;

  if (ranked.length === 0) {
    coffeeGrid.innerHTML = `
      <div class="loading-state">
        <p>No coffee items found in the database.</p>
      </div>
    `;
    return;
  }

  coffeeGrid.innerHTML = ranked
    .map((item, idx) => {
      const meta = getCoffeeMeta(item.name);
      const pendingCount = pendingVotesById.get(item.id) || 0;
      const isVoting = pendingCount > 0;
      const leaderClass = item.isLeader ? "is-leader" : "";
      const delayStyle = !hasAnimatedInitial
        ? `style="animation-delay: ${idx * 65}ms"`
        : "";
      const countClass = bumpedId === item.id ? "vote-count is-updated" : "vote-count";
      const safeName = escapeHtml(item.name);
      const leaderBadgeText = item.isJointLeader ? "Joint Leader" : "Leader";
      const leaderBannerText = item.isJointLeader
        ? "🏆 JOINT LEADER"
        : "🏆 CURRENT LEADER";

      return `
        <article class="coffee-card ${leaderClass}" data-id="${item.id}" ${delayStyle}>
          <div class="card-media">
            <img
              src="${meta.image}"
              alt="${safeName} coffee"
              class="card-image"
              loading="lazy"
              onerror="this.closest('.card-media').classList.add('img-fallback')"
            />
            <span class="rank-badge">${formatRankLabel(item.rank)}</span>
            ${
              item.isLeader
                ? `<span class="leader-badge">🏆 ${leaderBadgeText}</span>`
                : ""
            }
          </div>

          <div class="card-body">
            ${
              item.isLeader
                ? `<div class="card-leader-banner">${leaderBannerText}</div>`
                : ""
            }
            <div class="card-title-row">
              <span class="card-coffee-icon" aria-hidden="true">${meta.icon}</span>
              <h3 class="card-title">${safeName}</h3>
            </div>
            <p class="card-note">${escapeHtml(meta.note)}</p>

            <div class="vote-meter">
              <div class="vote-summary">
                <span class="vote-label">Votes</span>
                <span class="${countClass}" data-vote-count="${item.id}">${item.votes}</span>
              </div>
              <div class="progress-track" aria-hidden="true">
                <div class="progress-fill" style="width: ${item.barWidth}%"></div>
              </div>
            </div>

            <button
              type="button"
              class="btn-vote ${isVoting ? "is-voting" : ""}"
              data-vote-id="${item.id}"
              aria-label="Vote for ${safeName}"
            >
              ${
                isVoting
                  ? `<span class="btn-spinner" aria-hidden="true"></span><span>Voting...</span>`
                  : `<span aria-hidden="true">❤️</span><span>Vote</span>`
              }
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  hasAnimatedInitial = true;
}

function renderLeaderboard(rankedData) {
  const { ranked } = rankedData;

  if (ranked.length === 0) {
    leaderboardList.innerHTML = `<p class="loading-state">No coffees to rank yet.</p>`;
    return;
  }

  leaderboardList.innerHTML = ranked
    .map((item) => {
      const meta = getCoffeeMeta(item.name);
      const safeName = escapeHtml(item.name);
      const leaderClass = item.isLeader ? "is-leader" : "";
      const tagText = item.isJointLeader ? "🏆 Joint Leader" : "🏆 Leader";
      const voteWord = item.votes === 1 ? "vote" : "votes";

      return `
        <div class="leader-row ${leaderClass}" data-leader-id="${item.id}">
          <span class="leader-row-rank">${formatRankLabel(item.rank)}</span>
          <img
            src="${meta.image}"
            alt="${safeName}"
            class="leader-row-thumb"
            loading="lazy"
            onerror="this.style.visibility='hidden'"
          />
          <div class="leader-row-info">
            <div class="leader-row-name-wrap">
              <span class="leader-row-name">${safeName}</span>
              ${
                item.isLeader
                  ? `<span class="leader-row-tag">${tagText}</span>`
                  : ""
              }
            </div>
            <div class="leader-row-bar" aria-hidden="true">
              <div class="leader-row-bar-fill" style="width: ${item.barWidth}%"></div>
            </div>
          </div>
          <div class="leader-row-score">
            <span class="leader-row-votes">${item.votes} ${voteWord}</span>
            <span class="leader-row-share">${item.share}% share</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderAll(items, bumpedId = null) {
  currentItems = items;
  const rankedData = computeRankedItems(items);
  updateHeroStats(rankedData);
  renderCoffeeCards(rankedData, bumpedId);
  renderLeaderboard(rankedData);
}

function setVoteButtonLoadingState(itemId) {
  const button = coffeeGrid.querySelector(`[data-vote-id="${itemId}"]`);
  if (!button) return;
  const pendingCount = pendingVotesById.get(itemId) || 0;
  if (pendingCount > 0) {
    button.classList.add("is-voting");
    button.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>Voting...</span>`;
  } else {
    button.classList.remove("is-voting");
    button.innerHTML = `<span aria-hidden="true">❤️</span><span>Vote</span>`;
  }
}

async function fetchItems({ bumpedId = null, silentError = false } = {}) {
  const requestId = ++fetchSequence;
  try {
    const response = await fetch("/items", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const items = await response.json();

    // Ignore stale responses if a newer fetch has already started
    if (requestId !== fetchSequence) return;

    loadError.hidden = true;
    renderAll(items, bumpedId);
  } catch (error) {
    if (!silentError) {
      loadError.hidden = false;
      coffeeGrid.innerHTML = `
        <div class="loading-state">
          <p>Could not load coffee items from the server.</p>
        </div>
      `;
      leaderboardList.innerHTML = `
        <div class="loading-state">
          <p>Leaderboard is temporarily unavailable.</p>
        </div>
      `;
    }
    console.error("Failed to fetch coffee items:", error);
  }
}

async function submitVote(itemId) {
  // Increment in-flight counter so rapid repeated clicks are ALL sent and counted
  pendingVotesById.set(itemId, (pendingVotesById.get(itemId) || 0) + 1);
  setVoteButtonLoadingState(itemId);

  try {
    const response = await fetch(`/items/${itemId}/vote`, {
      method: "POST",
      headers: { Accept: "application/json" },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMessage =
        data.error || "Unable to submit your vote. Please try again.";
      showToast(errorMessage, "error");
      return;
    }

    // Apply the authoritative vote count returned by the server right away
    // only if it is newer than what we already hold.
    const existingIndex = currentItems.findIndex((item) => item.id === data.id);
    if (existingIndex !== -1 && data.votes >= currentItems[existingIndex].votes) {
      currentItems[existingIndex] = data;
    }

    // Decrement in-flight tracker for this coffee
    const nextPending = Math.max(0, (pendingVotesById.get(itemId) || 1) - 1);
    if (nextPending === 0) {
      pendingVotesById.delete(itemId);
    } else {
      pendingVotesById.set(itemId, nextPending);
    }

    // Update immediately with server data, then re-fetch full sorted list from DB
    renderAll(currentItems, data.id);
    await fetchItems({ bumpedId: data.id, silentError: true });

    showToast(`Voted for ${data.name}! Total: ${data.votes}`, "success");
  } catch (error) {
    const nextPending = Math.max(0, (pendingVotesById.get(itemId) || 1) - 1);
    if (nextPending === 0) {
      pendingVotesById.delete(itemId);
    } else {
      pendingVotesById.set(itemId, nextPending);
    }
    setVoteButtonLoadingState(itemId);
    showToast("Unable to submit your vote. Please try again.", "error");
    console.error("Vote submission failed:", error);
  }
}

// Event delegation for Vote buttons
coffeeGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-vote-id]");
  if (!button) return;

  const itemId = Number(button.dataset.voteId);
  if (!Number.isInteger(itemId) || itemId <= 0) return;

  button.classList.add("is-clicked");
  setTimeout(() => button.classList.remove("is-clicked"), 180);

  submitVote(itemId);
});

retryLoadBtn.addEventListener("click", () => {
  loadError.hidden = true;
  fetchItems();
});

// Mobile navigation drawer toggle
if (navToggle && navMenu) {
  navToggle.addEventListener("click", () => {
    const isOpen = navMenu.classList.toggle("is-open");
    navToggle.classList.toggle("is-open", isOpen);
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navMenu.addEventListener("click", (event) => {
    if (event.target.closest(".nav-link")) {
      navMenu.classList.remove("is-open");
      navToggle.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });
}

// Initial load from SQLite via GET /items
fetchItems();
