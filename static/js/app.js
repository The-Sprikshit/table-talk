/* Table Talk — frontend logic (vanilla JS, no framework needed) */

const API = "/api";

const el = {
  searchInput: document.getElementById("searchInput"),
  clearSearch: document.getElementById("clearSearch"),
  keywordChips: document.getElementById("keywordChips"),
  categoryFilter: document.getElementById("categoryFilter"),
  categoryList: document.getElementById("categoryList"),
  resultMeta: document.getElementById("resultMeta"),
  entryGrid: document.getElementById("entryGrid"),
  emptyState: document.getElementById("emptyState"),
  emptyStateHint: document.getElementById("emptyStateHint"),
  emptyStateAddBtn: document.getElementById("emptyStateAddBtn"),
  loadingState: document.getElementById("loadingState"),
  entryTotal: document.getElementById("entryTotal"),
  addEntryBtn: document.getElementById("addEntryBtn"),

  entryModalBackdrop: document.getElementById("entryModalBackdrop"),
  modalTitle: document.getElementById("modalTitle"),
  modalClose: document.getElementById("modalClose"),
  entryForm: document.getElementById("entryForm"),
  entryId: document.getElementById("entryId"),
  fieldName: document.getElementById("fieldName"),
  fieldUrl: document.getElementById("fieldUrl"),
  fieldPurpose: document.getElementById("fieldPurpose"),
  fieldKeywords: document.getElementById("fieldKeywords"),
  fieldCategory: document.getElementById("fieldCategory"),
  formError: document.getElementById("formError"),
  cancelBtn: document.getElementById("cancelBtn"),
  submitBtn: document.getElementById("submitBtn"),

  deleteModalBackdrop: document.getElementById("deleteModalBackdrop"),
  deleteModalClose: document.getElementById("deleteModalClose"),
  deleteEntryName: document.getElementById("deleteEntryName"),
  deleteCancelBtn: document.getElementById("deleteCancelBtn"),
  deleteConfirmBtn: document.getElementById("deleteConfirmBtn"),

  toastStack: document.getElementById("toastStack"),
};

let state = {
  keyword: "",
  category: "",
  q: "",
  entryToDelete: null,
};
let searchDebounce = null;

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------
async function apiGet(path) {
  const res = await fetch(`${API}${path}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

async function apiSend(path, method, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

async function apiDelete(path) {
  const res = await fetch(`${API}${path}`, { method: "DELETE" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  el.toastStack.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function renderCard(entry, index) {
  const card = document.createElement("article");
  card.className = "entry-card";
  card.style.animationDelay = `${Math.min(index * 35, 350)}ms`;

  const entryNum = String(index + 1).padStart(3, "0");
  const category = entry.category ? escapeHtml(entry.category) : "uncategorized";
  const purposeHtml = entry.purpose
    ? escapeHtml(entry.purpose)
    : '<span class="is-empty">No definition added yet.</span>';

  const nameHtml = entry.url
    ? `<a href="${escapeHtml(entry.url)}" target="_blank" rel="noopener">${escapeHtml(entry.name)} <span class="go-icon">&#8599;</span></a>`
    : escapeHtml(entry.name);

  const kwHtml = (entry.keyword_list || [])
    .map((k) => `<span class="kw-tag">${escapeHtml(k)}</span>`)
    .join("");

  card.innerHTML = `
    <div class="entry-actions">
      <button class="icon-btn" data-action="edit" title="Edit entry">&#9998;</button>
      <button class="icon-btn danger" data-action="delete" title="Delete entry">&#128465;</button>
    </div>
    <div class="entry-card-top">
      <span class="entry-number">No. ${entryNum}</span>
      <span class="entry-category">${category}</span>
    </div>
    <h3 class="entry-name">${nameHtml}</h3>
    <p class="entry-purpose ${entry.purpose ? "" : "is-empty"}">${purposeHtml}</p>
    <hr class="entry-divider">
    <div>
      <span class="entry-keywords-label">keywords</span>
      <span class="entry-keywords">${kwHtml}</span>
    </div>
  `;

  card.querySelector('[data-action="edit"]').addEventListener("click", () => openEditModal(entry));
  card.querySelector('[data-action="delete"]').addEventListener("click", () => openDeleteModal(entry));

  return card;
}

function renderEntries(entries) {
  el.entryGrid.innerHTML = "";
  if (entries.length === 0) {
    el.emptyState.hidden = false;
    el.emptyStateHint.textContent = state.keyword || state.q
      ? `Nothing filed under "${state.keyword || state.q}" yet. Add it below.`
      : "Add your first entry to start the index.";
    return;
  }
  el.emptyState.hidden = true;
  entries.forEach((entry, i) => el.entryGrid.appendChild(renderCard(entry, i)));
}

function renderKeywordChips(keywords) {
  el.keywordChips.innerHTML = "";
  keywords.forEach(({ keyword, count }) => {
    const chip = document.createElement("button");
    chip.className = "chip";
    chip.textContent = `${keyword} (${count})`;
    chip.dataset.keyword = keyword;
    if (state.keyword === keyword) chip.classList.add("is-active");
    chip.addEventListener("click", () => {
      el.searchInput.value = keyword;
      state.keyword = keyword;
      state.q = "";
      toggleClearBtn();
      loadEntries();
      updateChipActiveStates();
    });
    el.keywordChips.appendChild(chip);
  });
}

function updateChipActiveStates() {
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.classList.toggle("is-active", chip.dataset.keyword === state.keyword);
  });
}

function renderCategoryOptions(categories) {
  const current = el.categoryFilter.value;
  el.categoryFilter.innerHTML = '<option value="">All categories</option>';
  el.categoryList.innerHTML = "";
  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    el.categoryFilter.appendChild(opt);

    const dOpt = document.createElement("option");
    dOpt.value = cat;
    el.categoryList.appendChild(dOpt);
  });
  el.categoryFilter.value = current;
}

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------
async function loadStats() {
  const { total } = await apiGet("/stats");
  el.entryTotal.querySelector(".entry-total-num").textContent = total;
}

async function loadKeywords() {
  const { keywords } = await apiGet("/keywords?limit=18");
  renderKeywordChips(keywords);
}

async function loadCategories() {
  const { categories } = await apiGet("/categories");
  renderCategoryOptions(categories);
}

async function loadEntries() {
  el.loadingState.classList.add("is-visible");
  try {
    const params = new URLSearchParams();
    if (state.keyword) params.set("keyword", state.keyword);
    if (state.category) params.set("category", state.category);
    if (state.q) params.set("q", state.q);

    const { entries, count } = await apiGet(`/entries?${params.toString()}`);
    renderEntries(entries);

    if (state.keyword || state.category || state.q) {
      el.resultMeta.textContent = `${count} result${count !== 1 ? "s" : ""}`;
    } else {
      el.resultMeta.textContent = "";
    }
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    el.loadingState.classList.remove("is-visible");
  }
}

async function refreshAll() {
  await Promise.all([loadStats(), loadKeywords(), loadCategories(), loadEntries()]);
}

// ---------------------------------------------------------------------------
// Search wiring
// ---------------------------------------------------------------------------
function toggleClearBtn() {
  el.clearSearch.hidden = el.searchInput.value.trim() === "";
}

el.searchInput.addEventListener("input", () => {
  toggleClearBtn();
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => {
    const value = el.searchInput.value.trim();
    state.q = value;
    state.keyword = ""; // free-text search takes over from a chip selection
    updateChipActiveStates();
    loadEntries();
  }, 280);
});

el.clearSearch.addEventListener("click", () => {
  el.searchInput.value = "";
  state.q = "";
  state.keyword = "";
  toggleClearBtn();
  updateChipActiveStates();
  loadEntries();
});

el.categoryFilter.addEventListener("change", () => {
  state.category = el.categoryFilter.value;
  loadEntries();
});

// ---------------------------------------------------------------------------
// Add / Edit modal
// ---------------------------------------------------------------------------
function openAddModal() {
  el.deleteModalBackdrop.hidden = true;
  el.modalTitle.textContent = "Add an entry";
  el.entryForm.reset();
  el.entryId.value = "";
  el.formError.hidden = true;
  el.entryModalBackdrop.hidden = false;
  setTimeout(() => el.fieldName.focus(), 50);
}

function openEditModal(entry) {
  el.deleteModalBackdrop.hidden = true;
  el.modalTitle.textContent = "Edit entry";
  el.entryId.value = entry.id;
  el.fieldName.value = entry.name || "";
  el.fieldUrl.value = entry.url || "";
  el.fieldPurpose.value = entry.purpose || "";
  el.fieldKeywords.value = entry.keywords || "";
  el.fieldCategory.value = entry.category || "";
  el.formError.hidden = true;
  el.entryModalBackdrop.hidden = false;
  setTimeout(() => el.fieldName.focus(), 50);
}

function closeEntryModal() {
  el.entryModalBackdrop.hidden = true;
}

el.addEntryBtn.addEventListener("click", openAddModal);
el.emptyStateAddBtn.addEventListener("click", openAddModal);
el.modalClose.addEventListener("click", closeEntryModal);
el.cancelBtn.addEventListener("click", closeEntryModal);
el.entryModalBackdrop.addEventListener("click", (e) => {
  if (e.target === el.entryModalBackdrop) closeEntryModal();
});

el.entryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  el.formError.hidden = true;

  const payload = {
    name: el.fieldName.value.trim(),
    url: el.fieldUrl.value.trim(),
    purpose: el.fieldPurpose.value.trim(),
    keywords: el.fieldKeywords.value.trim(),
    category: el.fieldCategory.value.trim(),
  };

  const id = el.entryId.value;
  el.submitBtn.disabled = true;
  el.submitBtn.textContent = "Saving…";

  try {
    if (id) {
      await apiSend(`/entries/${id}`, "PUT", payload);
      showToast(`Updated "${payload.name}".`, "success");
    } else {
      await apiSend("/entries", "POST", payload);
      showToast(`Added "${payload.name}" to the index.`, "success");
    }
    closeEntryModal();
    await refreshAll();
  } catch (err) {
    el.formError.textContent = err.message;
    el.formError.hidden = false;
  } finally {
    el.submitBtn.disabled = false;
    el.submitBtn.textContent = "Save entry";
  }
});

// ---------------------------------------------------------------------------
// Delete modal
// ---------------------------------------------------------------------------
function openDeleteModal(entry) {
  el.entryModalBackdrop.hidden = true;
  state.entryToDelete = entry;
  el.deleteEntryName.textContent = entry.name;
  el.deleteModalBackdrop.hidden = false;
}

function closeDeleteModal() {
  el.deleteModalBackdrop.hidden = true;
  state.entryToDelete = null;
}

el.deleteModalClose.addEventListener("click", closeDeleteModal);
el.deleteCancelBtn.addEventListener("click", closeDeleteModal);
el.deleteModalBackdrop.addEventListener("click", (e) => {
  if (e.target === el.deleteModalBackdrop) closeDeleteModal();
});

el.deleteConfirmBtn.addEventListener("click", async () => {
  if (!state.entryToDelete) return;
  const { name, id } = state.entryToDelete;
  el.deleteConfirmBtn.disabled = true;
  el.deleteConfirmBtn.textContent = "Removing…";
  try {
    await apiDelete(`/entries/${id}`);
    showToast(`Removed "${name}" from the index.`, "success");
    closeDeleteModal();
    await refreshAll();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    el.deleteConfirmBtn.disabled = false;
    el.deleteConfirmBtn.textContent = "Remove entry";
  }
});

// ---------------------------------------------------------------------------
// Keyboard shortcuts
// ---------------------------------------------------------------------------
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!el.entryModalBackdrop.hidden) closeEntryModal();
    if (!el.deleteModalBackdrop.hidden) closeDeleteModal();
  }
  if (e.key === "/" && document.activeElement !== el.searchInput) {
    e.preventDefault();
    el.searchInput.focus();
  }
});

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
refreshAll();
