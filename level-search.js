const DATA_URL = "./phoenix2_songs.json";
console.info("level-search.js update-20 loaded");
const DIFF_URL = "./phoenix2_diff.json";

const CHANNEL_NAMES = {
  1: "K-Pop",
  2: "Original",
  3: "World Music",
  4: "Cross Channel",
  5: "숏컷",
  6: "리믹스",
  7: "풀송",
};

const STEP_LABELS = {
  single: "Single",
  double: "Double",
  coop: "Co-op",
};

const STEP_PREFIX = {
  single: "S",
  double: "D",
};

const LEVEL_NUMBERS = Array.from({ length: 28 }, (_, index) => index + 1);
const BONUS_LEVEL = "??";
const COOP_VALUES = [2, 3, 4, 5];

const FALLBACK_NEW_SONG_IDS = ["k001", "k002", "k003", "k004", "o001", "o002", "o003", "o004", "o005", "o006", "o007", "o008", "w001", "w002", "w003", "w004", "w005", "c001", "c002"];

let songs = [];
let newSongIds = new Set(FALLBACK_NEW_SONG_IDS);
let selectedType = "single";
let selectedLevel = "S1";

const $stepButtons = Array.from(document.querySelectorAll(".step-type-button"));
const $levelButtons = document.querySelector("#levelButtons");
const $count = document.querySelector("#countText");
const $results = document.querySelector("#results");

function channelCode(channel) {
  return String(channel).padStart(2, "0");
}

function sequenceNumber(id) {
  const digits = String(id ?? "").replace(/\D/g, "");
  return digits || "-";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function titleForSort(song) {
  return String(song.titleKo || song.titleEn || "");
}

function valuesForType(song, type) {
  if (type === "single") return song.single || [];
  if (type === "double") return song.double || [];
  if (type === "coop") return song.coop || [];
  return [];
}

function normalizeLevelValue(value) {
  return String(value ?? "").trim().toUpperCase();
}

function isInvalidLevelValue(value) {
  const normalized = normalizeLevelValue(value);
  return normalized === "S0" || normalized === "D0" || normalized === "0";
}

function isInvalidCoopValue(value) {
  return Number(value) === 8 || Number(value) <= 0;
}

function displaySelectedLabel(type, value) {
  if (type === "coop") return `${value}인`;
  return String(value);
}

function buildLevelValue(type, numberOrBonus) {
  if (type === "coop") return String(numberOrBonus);
  return `${STEP_PREFIX[type]}${numberOrBonus}`;
}

function defaultLevelForType(type) {
  if (type === "single") return "S1";
  if (type === "double") return "D1";
  return "2";
}


function levelItemsForType(type) {
  return type === "coop" ? COOP_VALUES : [...LEVEL_NUMBERS, BONUS_LEVEL];
}

function levelLabelForSlider(type, item) {
  return type === "coop" ? `${item}인` : String(item);
}

function indexForSelectedLevel(type, selected) {
  const items = levelItemsForType(type);
  const normalizedSelected = normalizeLevelValue(selected);
  const foundIndex = items.findIndex((item) =>
    normalizeLevelValue(buildLevelValue(type, item)) === normalizedSelected
  );
  return foundIndex >= 0 ? foundIndex : 0;
}

function percentForSelectedLevel(type, selected) {
  const items = levelItemsForType(type);
  const maxIndex = Math.max(items.length - 1, 1);
  const index = indexForSelectedLevel(type, selected);
  return Math.round((index / maxIndex) * 100);
}

function indexFromPercent(type, percentValue) {
  const items = levelItemsForType(type);
  const maxIndex = Math.max(items.length - 1, 0);
  if (maxIndex <= 0) return 0;

  const percent = Math.min(100, Math.max(0, Number(percentValue) || 0));
  return Math.round((percent / 100) * maxIndex);
}

function updateSliderVisual(input) {
  if (!input) return;

  const index = indexFromPercent(selectedType, input.value);
  const items = levelItemsForType(selectedType);
  const item = items[index] ?? items[0];
  const value = buildLevelValue(selectedType, item);
  const label = levelLabelForSlider(selectedType, item);

  input.style.setProperty("--slider-progress", `${input.value}%`);
  input.dataset.level = value;

  const root = input.closest(".range-level-ui");
  const labelEl = root?.querySelector(".range-value-label");
  if (labelEl) labelEl.textContent = label;
}


function renderStepButtons() {
  $stepButtons.forEach((button) => {
    const active = button.dataset.type === selectedType;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function renderLevelButtons() {
  const items = levelItemsForType(selectedType);
  const selectedIndex = indexForSelectedLevel(selectedType, selectedLevel);
  const maxIndex = Math.max(items.length - 1, 0);
  const selectedItem = items[selectedIndex] ?? items[0];
  const selectedLabel = levelLabelForSlider(selectedType, selectedItem);
  const progress = percentForSelectedLevel(selectedType, selectedLevel);
  const firstLabel = levelLabelForSlider(selectedType, items[0]);
  const lastLabel = levelLabelForSlider(selectedType, items[maxIndex]);

  $levelButtons.classList.toggle("coop-mode", selectedType === "coop");
  $levelButtons.classList.add("range-mode");
  $levelButtons.innerHTML = `
    <div class="range-level-ui ${selectedType === "coop" ? "coop-range-ui" : ""}">
      <div class="range-value-row">
        <span class="range-value-label">${escapeHtml(selectedLabel)}</span>
      </div>
      <input
        id="levelSlider"
        class="level-range-input"
        type="range"
        min="0"
        max="100"
        step="1"
        value="${progress}"
        data-level="${escapeHtml(selectedLevel)}"
        aria-label="레벨 선택"
        style="--slider-progress: ${progress}%"
      />
      <div class="range-scale" aria-hidden="true">
        <span>${escapeHtml(firstLabel)}</span>
        <span>${escapeHtml(lastLabel)}</span>
      </div>
    </div>
  `;
}

function levelChips(values, selectedValue = null) {
  const validValues = (values || []).filter((value) => !isInvalidLevelValue(value));
  if (!validValues.length) {
    return '<span class="level-chip empty-chip">-</span>';
  }
  return validValues.map((v) => {
    const selected = selectedValue !== null && normalizeLevelValue(v) === normalizeLevelValue(selectedValue);
    const cls = selected ? "level-chip selected" : "level-chip";
    return `<span class="${cls}">${escapeHtml(v)}</span>`;
  }).join("");
}

function coopChips(values, selectedValue = null) {
  const validValues = (values || []).filter((value) => !isInvalidCoopValue(value));
  if (!validValues.length) {
    return '<span class="level-chip empty-chip">-</span>';
  }
  return validValues.map((v) => {
    const selected = selectedValue !== null && normalizeLevelValue(v) === normalizeLevelValue(selectedValue);
    const cls = selected ? "level-chip selected" : "level-chip";
    return `<span class="${cls}">${escapeHtml(v)}인</span>`;
  }).join("");
}

function cardTemplate(song) {
  const channelName = CHANNEL_NAMES[song.channel] ?? "Unknown";
  const koTitle = song.titleKo || song.titleEn || "제목 없음";
  const enTitle = song.titleEn && song.titleEn !== koTitle ? song.titleEn : "";
  const isNewSong = newSongIds.has(song.id);

  return `
    <article class="level-card${isNewSong ? " new-song-card" : ""}">
      <div class="level-card-top">
        <span class="channel mini-channel">${channelCode(song.channel)} ${escapeHtml(channelName)}</span>
        <span class="mini-seq">${isNewSong ? '<b class="new-song-badge mini-new-badge">신곡</b>' : ""}순번 ${escapeHtml(sequenceNumber(song.id))}</span>
      </div>

      <div class="level-card-title-block">
        <h2 class="mini-title-ko">${escapeHtml(koTitle)}</h2>
        ${enTitle ? `<p class="mini-title-en">${escapeHtml(enTitle)}</p>` : ""}
      </div>

      <div class="mini-info">
        <span>Artist: ${escapeHtml(song.artist || "-")}</span>
        <span>BPM: ${escapeHtml(song.bpm || "-")}</span>
      </div>
    </article>
  `;
}

function matchesSelectedLevel(song, type, level) {
  return valuesForType(song, type).some((value) => {
    if (type === "coop" && isInvalidCoopValue(value)) return false;
    if (type !== "coop" && isInvalidLevelValue(value)) return false;
    return normalizeLevelValue(value) === normalizeLevelValue(level);
  });
}

function render() {
  renderStepButtons();
  renderLevelButtons();

  const result = songs
    .filter((song) => matchesSelectedLevel(song, selectedType, selectedLevel))
    .sort((a, b) =>
      titleForSort(a).localeCompare(titleForSort(b), "ko-KR", { sensitivity: "base" }) ||
      a.channel - b.channel ||
      String(a.id).localeCompare(String(b.id))
    );

  const label = `${STEP_LABELS[selectedType]} ${displaySelectedLabel(selectedType, selectedLevel)}`;
  $count.textContent = `${label} · ${result.length.toLocaleString("ko-KR")}개 결과`;

  if (!result.length) {
    $results.innerHTML = '<div class="empty">해당 조건의 곡이 없습니다.</div>';
    return;
  }

  $results.innerHTML = result.map((song) => cardTemplate(song, selectedType, selectedLevel)).join("");
}

async function init() {
  try {
    const [songsResponse, diffResponse] = await Promise.all([
      fetch(DATA_URL, { cache: "no-store" }),
      fetch(DIFF_URL, { cache: "no-store" }).catch(() => null),
    ]);

    if (!songsResponse.ok) throw new Error(`HTTP ${songsResponse.status}`);
    songs = await songsResponse.json();

    if (diffResponse && diffResponse.ok) {
      const diffData = await diffResponse.json();
      if (Array.isArray(diffData.newSongs)) {
        newSongIds = new Set(diffData.newSongs);
      }
    }

    render();
  } catch (error) {
    console.error(error);
    $count.textContent = "데이터 로드 실패";
    $results.innerHTML = '<div class="error">phoenix2_songs.json 파일을 불러오지 못했습니다. GitHub Pages로 접속했는지, 파일명이 정확한지 확인해주세요.</div>';
  }
}

$stepButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedType = button.dataset.type;
    selectedLevel = defaultLevelForType(selectedType);
    render();
  });
});

$levelButtons.addEventListener("input", (event) => {
  const input = event.target.closest(".level-range-input");
  if (!input) return;
  updateSliderVisual(input);
});

$levelButtons.addEventListener("change", (event) => {
  const input = event.target.closest(".level-range-input");
  if (!input) return;

  updateSliderVisual(input);
  const nextLevel = input.dataset.level;
  if (!nextLevel || normalizeLevelValue(nextLevel) === normalizeLevelValue(selectedLevel)) return;

  selectedLevel = nextLevel;
  render();
});

init();
