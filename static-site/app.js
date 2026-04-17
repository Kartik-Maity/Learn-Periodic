/* ============================================================
   app.js – Pure JS implementation of the Periodic Table site
   Depends on: data.js (loaded first)
   ============================================================ */

'use strict';

// ----------------------------------------------------------------
//  Global state
// ----------------------------------------------------------------
let ELEMENTS = [];          // loaded from inlined ELEMENTS_DATA
let selectedElement = null; // currently open element in panel
let activeCategories = [];  // filter: active categories

// ----------------------------------------------------------------
//  Bootstrap – use inlined data (no fetch needed)
// ----------------------------------------------------------------
function loadElements() {
  if (!ELEMENTS.length) {
    ELEMENTS = ELEMENTS_DATA; // ELEMENTS_DATA is defined in data.js
  }
  return ELEMENTS;
}

// ================================================================
//  SHARED: HEADER / SEARCH / NAV
// ================================================================
function initHeader() {
  // Hamburger toggle
  const btn = document.getElementById('hamburger-btn');
  const mobileNav = document.getElementById('mobile-nav');
  const icon = document.getElementById('hamburger-icon');
  if (btn && mobileNav) {
    btn.addEventListener('click', () => {
      const isOpen = !mobileNav.classList.contains('hidden');
      mobileNav.classList.toggle('hidden', isOpen);
      btn.setAttribute('aria-expanded', String(!isOpen));
      icon.innerHTML = isOpen
        ? '<path d="M3 12h18M3 6h18M3 18h18"/>'
        : '<path d="M18 6 6 18M6 6l12 12"/>';
    });
  }

  // Search
  const searchInput = document.getElementById('global-search');
  const dropdown = document.getElementById('search-dropdown');
  if (!searchInput || !dropdown) return;

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim();
    if (!q || !ELEMENTS.length) { dropdown.classList.add('hidden'); return; }
    const results = searchElements(ELEMENTS, q, 8);
    if (!results.length) { dropdown.classList.add('hidden'); return; }
    dropdown.innerHTML = results.map(el => {
      const info = CATEGORY_INFO[el.category];
      return `<div class="search-result-item" data-num="${el.atomicNumber}" role="option" tabindex="0">
        <div class="search-result-symbol" style="background:${info.bg};color:${info.text}">${el.symbol}</div>
        <div>
          <div class="search-result-name">${el.name}</div>
          <div class="search-result-num">#${el.atomicNumber} · ${info.label}</div>
        </div>
      </div>`;
    }).join('');
    dropdown.classList.remove('hidden');

    dropdown.querySelectorAll('.search-result-item').forEach(item => {
      const select = () => {
        const num = parseInt(item.dataset.num, 10);
        const el = ELEMENTS.find(e => e.atomicNumber === num);
        if (!el) return;
        searchInput.value = '';
        dropdown.classList.add('hidden');
        // Navigate to table page and open panel
        if (window.location.pathname.endsWith('index.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/')) {
          openPanel(el);
        } else {
          window.location.href = `index.html#el-${el.symbol}`;
        }
      };
      item.addEventListener('click', select);
      item.addEventListener('keydown', e => { if (e.key === 'Enter') select(); });
    });
  });

  document.addEventListener('click', e => {
    if (!dropdown.contains(e.target) && e.target !== searchInput) {
      dropdown.classList.add('hidden');
    }
  });

  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') { dropdown.classList.add('hidden'); searchInput.value = ''; }
  });
}

// ================================================================
//  PAGE 1: PERIODIC TABLE
// ================================================================
function initPeriodicTable() {
  loadElements();
  initHeader();
  buildCategoryLegend();
  buildTable();
  buildPanel();

  // Handle hash navigation (from search on other pages)
  const hash = window.location.hash;
  if (hash && hash.startsWith('#el-')) {
    const sym = hash.slice(4);
    const el = ELEMENTS.find(e => e.symbol === sym);
    if (el) setTimeout(() => openPanel(el), 100);
  }
}

// ── Category legend ──────────────────────────────────────────────
function buildCategoryLegend() {
  const container = document.getElementById('category-legend');
  if (!container) return;
  container.innerHTML = ALL_CATEGORIES.map(cat => {
    const info = CATEGORY_INFO[cat];
    return `<button class="category-btn" data-cat="${cat}" aria-pressed="false"
      style="color:${info.text};border-color:${info.border}">
      <span class="category-dot" style="background:${info.text}"></span>
      ${info.label}
    </button>`;
  }).join('');

  container.querySelectorAll('.category-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.cat;
      const isActive = activeCategories.includes(cat);
      if (isActive) {
        activeCategories = activeCategories.filter(c => c !== cat);
        btn.setAttribute('aria-pressed', 'false');
        btn.classList.remove('active');
        btn.style.background = 'transparent';
      } else {
        activeCategories.push(cat);
        btn.setAttribute('aria-pressed', 'true');
        btn.classList.add('active');
        const info = CATEGORY_INFO[cat];
        btn.style.background = info.bg;
        btn.style.boxShadow = `0 0 0 1.5px ${info.border}`;
      }
      updateTableFilter();
    });
  });
}

function updateTableFilter() {
  const cards = document.querySelectorAll('.element-card');
  cards.forEach(card => {
    const cat = card.dataset.category;
    if (activeCategories.length === 0 || activeCategories.includes(cat)) {
      card.classList.remove('dimmed');
    } else {
      card.classList.add('dimmed');
    }
  });
}

// ── Periodic table grid ──────────────────────────────────────────
function buildTable() {
  const grid = document.getElementById('periodic-table');
  if (!grid) return;
  const layout = buildLayout(ELEMENTS);
  let html = '';

  // Period labels (rows 1-7)
  for (let p = 2; p <= 7; p++) {
    html += `<div class="grid-label-period" style="grid-column:1;grid-row:${p}" aria-label="Period ${p}">${p}</div>`;
  }
  // Group labels (cols 1-18)
  for (let g = 1; g <= 18; g++) {
    html += `<div class="grid-label-group" style="grid-column:${g};grid-row:0">${g}</div>`;
  }
  // Lanthanide / Actinide connector
  html += `<div class="grid-label-ln-ac" style="grid-column:1/span 2;grid-row:9">Ln →</div>`;
  html += `<div class="grid-label-ln-ac" style="grid-column:1/span 2;grid-row:10">Ac →</div>`;

  // Element cards
  layout.forEach(({ n, col, row }) => {
    const el = ELEMENTS[n - 1];
    const info = CATEGORY_INFO[el.category];
    const mass = el.atomicMass.toFixed(el.atomicMass < 100 ? 3 : 2);
    html += `<div style="grid-column:${col};grid-row:${row}" role="gridcell">
      <div class="element-card"
        role="button" tabindex="0"
        aria-label="${el.name}, symbol ${el.symbol}, atomic number ${el.atomicNumber}"
        aria-pressed="false"
        data-num="${n}" data-category="${el.category}" data-symbol="${el.symbol}"
        style="background:${info.bg};border-color:${info.border};color:${info.text}">
        <div class="card-num">${n}</div>
        <div class="card-symbol">${el.symbol}</div>
        <div class="card-bottom">
          <div class="card-name">${el.name}</div>
          <div class="card-mass">${mass}</div>
        </div>
      </div>
    </div>`;
  });

  grid.innerHTML = html;

  // Event delegation
  grid.addEventListener('click', e => {
    const card = e.target.closest('.element-card');
    if (!card || card.classList.contains('dimmed')) return;
    const num = parseInt(card.dataset.num, 10);
    const el = ELEMENTS[num - 1];
    if (selectedElement && selectedElement.atomicNumber === el.atomicNumber) {
      closePanel();
    } else {
      openPanel(el);
    }
  });

  grid.addEventListener('keydown', e => {
    const card = e.target.closest('.element-card');
    if (!card) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      card.click();
    }
    // Arrow key navigation
    const num = parseInt(card.dataset.num, 10);
    const layout2 = buildLayout(ELEMENTS);
    const cell = layout2.find(c => c.n === num);
    if (!cell) return;
    let target;
    if (e.key === 'ArrowRight') target = layout2.find(c => c.row === cell.row && c.col === cell.col + 1);
    if (e.key === 'ArrowLeft')  target = layout2.find(c => c.row === cell.row && c.col === cell.col - 1);
    if (e.key === 'ArrowDown')  target = layout2.find(c => c.col === cell.col && c.row === cell.row + 1);
    if (e.key === 'ArrowUp')    target = layout2.find(c => c.col === cell.col && c.row === cell.row - 1);
    if (target) {
      e.preventDefault();
      const targetCard = grid.querySelector(`[data-num="${target.n}"] .element-card`);
      targetCard && targetCard.focus();
    }
  });
}

// ── Element detail panel ─────────────────────────────────────────
function buildPanel() {
  const overlay = document.getElementById('panel-overlay');
  const panel = document.getElementById('element-panel');
  if (!overlay || !panel) return;
  overlay.addEventListener('click', closePanel);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });
}

function openPanel(el) {
  selectedElement = el;
  const panel = document.getElementById('element-panel');
  const overlay = document.getElementById('panel-overlay');
  if (!panel || !overlay) return;

  // Deselect previous
  document.querySelectorAll('.element-card.selected').forEach(c => {
    c.classList.remove('selected'); c.setAttribute('aria-pressed','false');
  });
  // Select current
  const card = document.querySelector(`.element-card[data-num="${el.atomicNumber}"]`);
  if (card) { card.classList.add('selected'); card.setAttribute('aria-pressed','true'); }

  const info = CATEGORY_INFO[el.category];
  const isMobile = window.innerWidth < 768;
  const stateLabel = { solid: '🔵 Solid', liquid: '💧 Liquid', gas: '💨 Gas', unknown: '❓ Unknown' }[el.state];

  const prev = el.atomicNumber > 1   ? ELEMENTS[el.atomicNumber - 2] : null;
  const next = el.atomicNumber < 118 ? ELEMENTS[el.atomicNumber]     : null;

  panel.innerHTML = `
    ${isMobile ? '<div class="panel-drag"></div>' : ''}
    <div class="panel-hero" style="background:${info.bg};border-bottom-color:${info.border}">
      <button class="panel-close" id="panel-close-btn" aria-label="Close element panel">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
      <div class="panel-hero-row">
        <div class="panel-symbol-box" style="background:${info.border}60;color:${info.text}">${el.symbol}</div>
        <div class="panel-info">
          <h2 class="panel-name" style="color:${info.text}">${el.name}</h2>
          <div class="panel-meta" style="color:${info.text}cc">
            <span>#${el.atomicNumber}</span>
            <span>${formatAtomicMass(el.atomicMass)} u</span>
          </div>
          <div class="panel-badges">
            <span class="panel-badge" style="background:${info.border}80;color:${info.text};border-color:${info.border}">${stateLabel}</span>
            <span class="panel-badge" style="background:${info.border}80;color:${info.text};border-color:${info.border}">${info.label}</span>
          </div>
          <p class="panel-discovery" style="color:${info.text}bb">Discovered by ${el.discoveredBy}, ${el.yearDiscovered}</p>
        </div>
      </div>
    </div>

    <div style="flex:1;overflow-y:auto">
      <!-- Properties -->
      <div class="panel-section">
        <div class="panel-section-title">Properties</div>
        <div class="prop-grid">
          ${[
            ['Period', String(el.period)],
            ['Group', el.group ? String(el.group) : 'N/A'],
            ['Block', el.block.toUpperCase()],
            ['Category', info.label],
            ['Electronegativity', formatElectronegativity(el.electronegativity) + (el.electronegativity ? ' (Pauling)' : '')],
            ['Ionization Energy', formatIonizationEnergy(el.ionizationEnergy)],
            ['Melting Point', formatTemperature(el.meltingPoint)],
            ['Boiling Point', formatTemperature(el.boilingPoint)],
            ['Density', formatDensity(el.density)],
            ['Oxidation States', formatOxidationStates(el.oxidationStates)],
          ].map(([label, val]) => `
            <div class="prop-cell">
              <div class="prop-label">${label}</div>
              <div class="prop-value">${val}</div>
            </div>`).join('')}
        </div>
      </div>

      <!-- Electron Configuration -->
      <div class="panel-section">
        <div class="panel-section-title">Electron Configuration</div>
        <div class="electron-config-box">${el.electronConfiguration}</div>
        <div class="electron-config-short">${el.electronConfigShort}</div>
        <div class="electron-vis" aria-label="Electron shell diagram for ${el.name}">
          ${buildElectronSVG(el, info)}
          <div class="shell-labels">
            ${el.electronShells.map((count, i) =>
              `<span class="shell-label"><strong>Shell ${i+1}:</strong> ${count}e⁻</span>`
            ).join('')}
          </div>
        </div>
      </div>

      <!-- Description -->
      <div class="panel-section">
        <div class="panel-section-title">About</div>
        <p style="font-size:0.875rem;color:var(--text-secondary);line-height:1.7">${el.description}</p>
      </div>

      <!-- Real-world uses -->
      <div class="panel-section">
        <div class="use-cases-title">Real-World Uses</div>
        ${el.realWorldUses.map(use => `
          <div class="use-case-item">
            <div class="use-case-dot" style="background:${info.text}"></div>
            <div class="use-case-text">${use}</div>
          </div>`).join('')}
      </div>

      <!-- Fun Fact -->
      <div class="panel-section">
        <div class="fun-fact-box" style="background:${info.bg};border-color:${info.border}">
          <span class="fun-fact-icon">💡</span>
          <div>
            <div class="fun-fact-title" style="color:${info.text}">Fun Fact</div>
            <div class="fun-fact-text" style="color:${info.text}dd">${el.funFact}</div>
          </div>
        </div>
      </div>

      <!-- Navigation footer -->
      <div class="panel-footer">
        <div class="btn-row">
          <button class="btn btn-secondary btn-sm" style="flex:1" id="panel-prev-btn" ${!prev ? 'disabled' : ''}>
            ← ${prev ? prev.name : 'First'}
          </button>
          <button class="btn btn-secondary btn-sm" style="flex:1" id="panel-next-btn" ${!next ? 'disabled' : ''}>
            ${next ? next.name : 'Last'} →
          </button>
        </div>
        <div class="btn-row2">
          <button class="btn btn-secondary btn-sm" style="flex:1" id="panel-compare-btn">⇄ Compare</button>
          <button class="btn btn-secondary btn-sm" id="panel-share-btn">🔗 Share</button>
        </div>
      </div>
    </div>
  `;

  // Wire panel buttons
  document.getElementById('panel-close-btn')?.addEventListener('click', closePanel);
  document.getElementById('panel-prev-btn')?.addEventListener('click', () => prev && openPanel(prev));
  document.getElementById('panel-next-btn')?.addEventListener('click', () => next && openPanel(next));
  document.getElementById('panel-compare-btn')?.addEventListener('click', () => {
    window.location.href = `compare.html?a=${el.symbol}`;
  });
  document.getElementById('panel-share-btn')?.addEventListener('click', () => {
    const url = `${window.location.origin}${window.location.pathname}#el-${el.symbol}`;
    navigator.clipboard?.writeText(url).then(() => {
      const btn = document.getElementById('panel-share-btn');
      if (btn) { const old = btn.textContent; btn.textContent = '✅ Copied!'; setTimeout(() => btn.textContent = old, 2000); }
    });
  });

  // Animate + show
  overlay.classList.remove('hidden');
  panel.classList.remove('hidden');
  panel.classList.remove('animate-slide-in-right', 'animate-slide-in-up');
  // Force reflow
  void panel.offsetWidth;
  panel.classList.add(isMobile ? 'animate-slide-in-up' : 'animate-slide-in-right');
  panel.focus();

  // Lock body scroll on mobile
  if (isMobile) document.body.style.overflow = 'hidden';
}

function closePanel() {
  selectedElement = null;
  const panel = document.getElementById('element-panel');
  const overlay = document.getElementById('panel-overlay');
  if (panel) panel.classList.add('hidden');
  if (overlay) overlay.classList.add('hidden');
  document.querySelectorAll('.element-card.selected').forEach(c => {
    c.classList.remove('selected'); c.setAttribute('aria-pressed','false');
  });
  document.body.style.overflow = '';
}

// Electron shell SVG
function buildElectronSVG(el, info) {
  const shells = el.electronShells;
  const SIZE = 200, CX = 100, CY = 100, NUCLEUS_R = 16;
  const SHELL_STEP = (SIZE / 2 - NUCLEUS_R - 12) / Math.max(shells.length, 1);
  const ELECTRON_R = 3.5;

  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  let svg = `<svg width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" class="overflow-visible" role="img" aria-hidden="true">`;

  shells.forEach((count, sIdx) => {
    const r = NUCLEUS_R + (sIdx + 1) * SHELL_STEP;
    svg += `<circle cx="${CX}" cy="${CY}" r="${r}" fill="none" stroke="${info.border}" stroke-width="1" opacity="0.6"/>`;
    for (let eIdx = 0; eIdx < count; eIdx++) {
      const angle = (2 * Math.PI * eIdx) / count - Math.PI / 2;
      const x = CX + r * Math.cos(angle);
      const y = CY + r * Math.sin(angle);
      const animStyle = !prefersReducedMotion
        ? `style="animation:spin-slow ${4 + sIdx * 2}s linear infinite;transform-origin:${CX}px ${CY}px;animation-delay:${eIdx * 0.1}s"`
        : '';
      svg += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${ELECTRON_R}" fill="${info.text}" opacity="0.9" ${animStyle}/>`;
    }
  });

  const textSize = shells.length > 5 ? 7 : 8;
  svg += `<circle cx="${CX}" cy="${CY}" r="${NUCLEUS_R}" fill="${info.text}" opacity="0.95"/>
    <text x="${CX}" y="${CY}" text-anchor="middle" dominant-baseline="central" fill="white" font-size="${textSize}" font-weight="bold" font-family="'Inter',sans-serif">${el.symbol}</text>`;
  svg += `</svg>`;
  return svg;
}


// ================================================================
//  PAGE 2: QUIZ
// ================================================================
function initQuiz() {
  loadElements();
  initHeader();

  const root = document.getElementById('quiz-root');
  if (!root) return;

  // Quiz state
  const state = {
    phase: 'home',       // 'home' | 'playing' | 'done'
    mode: 'practice',
    category: null,
    questions: [],
    idx: 0,
    score: 0,
    xp: 0,
    streak: 0,
    maxStreak: 0,
    startTime: 0,
    finalTime: 0,
    newBadges: [],
    timerInterval: null,
    timeLeft: 0,
  };

  function render() {
    if (state.phase === 'home') renderHome();
    else if (state.phase === 'playing') renderPlaying();
    else renderDone();
  }

  // ── HOME ────────────────────────────────────────────────────────
  function renderHome() {
    const storedBadges = getStoredBadges();
    const modeMeta = {
      practice: { icon: '📚', desc: '10 questions · No timer · Hints available' },
      standard: { icon: '🎯', desc: '15 questions · 30s per question' },
      speed:    { icon: '⚡', desc: '20 questions · 15s per question' },
      survival: { icon: '💀', desc: 'Unlimited · 3 wrong = game over' },
      category: { icon: '📖', desc: '10 questions · Choose a category' },
    };

    const quizCategories = ALL_CATEGORIES.filter(c => c !== 'unknown');

    root.innerHTML = `
      <div class="quiz-home animate-fade-in">
        <h1 class="quiz-home-title">🎯 Chemistry Quiz</h1>
        <p class="quiz-home-desc">Test your knowledge of the periodic table across 5 exciting modes.</p>

        ${storedBadges.length ? `
        <div class="badges-section">
          <div class="badges-section-title">Your Badges</div>
          <div class="badges-row">
            ${BADGES.map(b => `<span class="badge-icon ${storedBadges.includes(b.id) ? '' : 'locked'}" title="${b.name}: ${b.description}">${b.emoji}</span>`).join('')}
          </div>
        </div>` : ''}

        <div class="mode-list" id="mode-list">
          ${Object.entries(modeMeta).map(([mode, meta]) => `
            <button class="mode-btn ${state.mode === mode ? 'active' : ''}" data-mode="${mode}">
              <span class="mode-icon">${meta.icon}</span>
              <div>
                <div class="mode-name">${mode === 'speed' ? 'Speed Round' : mode.charAt(0).toUpperCase() + mode.slice(1)}</div>
                <div class="mode-desc">${meta.desc}</div>
              </div>
            </button>
          `).join('')}
        </div>

        ${state.mode === 'category' ? `
        <div class="cat-picker">
          <div class="cat-picker-title">Choose Category</div>
          <div class="cat-picker-btns">
            ${quizCategories.map(cat => {
              const info = CATEGORY_INFO[cat];
              const active = state.category === cat;
              return `<button class="cat-pick-btn ${active ? 'active' : ''}" data-cat="${cat}"
                style="${active ? `background:${info.bg};color:${info.text};border-color:${info.border}` : ''}">${info.label}</button>`;
            }).join('')}
          </div>
        </div>` : ''}

        <button class="btn btn-primary btn-lg btn-full" id="start-quiz-btn"
          ${state.mode === 'category' && !state.category ? 'disabled' : ''}>
          Start Quiz 🚀
        </button>
      </div>
    `;

    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.mode;
        state.category = null;
        render();
      });
    });
    document.querySelectorAll('.cat-pick-btn').forEach(btn => {
      btn.addEventListener('click', () => { state.category = btn.dataset.cat; render(); });
    });
    document.getElementById('start-quiz-btn')?.addEventListener('click', startQuiz);
  }

  function startQuiz() {
    const cfg = QUIZ_MODES[state.mode];
    state.questions = generateQuestions(ELEMENTS, cfg.questionCount, state.category ?? undefined);
    state.idx = 0; state.score = 0; state.xp = 0;
    state.streak = 0; state.maxStreak = 0;
    state.startTime = Date.now(); state.finalTime = 0;
    state.newBadges = [];
    state.phase = 'playing';
    render();
  }

  // ── PLAYING ─────────────────────────────────────────────────────
  function renderPlaying() {
    const q = state.questions[state.idx];
    const cfg = QUIZ_MODES[state.mode];
    const modeLabel = state.mode === 'speed' ? 'Speed Round' : state.mode;

    root.innerHTML = `
      <div class="animate-fade-in">
        <div class="quiz-top-bar">
          <button class="quiz-quit-btn" id="quiz-quit">← Quit</button>
          <div class="quiz-mode-label">${modeLabel}</div>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-bar-track">
            <div class="progress-bar-fill" style="width:${(state.idx / state.questions.length) * 100}%"></div>
          </div>
          <div class="progress-bar-label">${state.idx + 1} / ${state.questions.length === 999 ? '∞' : state.questions.length}</div>
        </div>
        <div id="streak-msg-wrap" aria-live="polite"></div>
        ${renderQuizCard(q, cfg)}
      </div>
    `;

    document.getElementById('quiz-quit')?.addEventListener('click', () => {
      clearTimer(); state.phase = 'home'; render();
    });

    wireQuizCard(q, cfg);
  }

  function renderQuizCard(q, cfg) {
    const info = CATEGORY_INFO[q.element.category];
    return `
      <div class="quiz-card" id="quiz-card">
        <div class="quiz-card-header">
          <span class="quiz-q-num">Question <strong>${state.idx + 1}</strong> of ${state.questions.length === 999 ? '∞' : state.questions.length}</span>
          <div class="quiz-meta-right">
            ${state.streak >= 3 ? `<span class="quiz-streak">🔥 ${state.streak}</span>` : ''}
            <span class="quiz-xp">${state.xp} XP</span>
          </div>
        </div>
        ${cfg.timePerQuestion ? `
        <div class="timer-bar-wrap">
          <div class="timer-bar-track">
            <div class="timer-bar-fill" id="timer-bar" style="width:100%"></div>
          </div>
        </div>` : ''}
        <div class="quiz-body">
          <div class="quiz-el-chip">
            <div class="quiz-el-symbol-box" style="background:${info.bg};color:${info.text};border-color:${info.border}">${q.element.symbol}</div>
            <div>
              <div class="quiz-el-cat" style="color:${info.text}">${info.label}</div>
              <div class="quiz-el-num">Atomic number ${q.element.atomicNumber}</div>
            </div>
          </div>
          <div class="quiz-question">${q.question}</div>
          <div class="quiz-options" id="quiz-options">
            ${q.options.map((opt, i) => `
              <button class="quiz-option" data-opt="${encodeURIComponent(opt)}" id="opt-${i}">${opt}</button>
            `).join('')}
          </div>
          <div id="timeout-msg-wrap"></div>
        </div>
        <div id="explanation-wrap"></div>
      </div>
    `;
  }

  let timerInterval = null;
  function clearTimer() { clearInterval(timerInterval); timerInterval = null; }

  function wireQuizCard(q, cfg) {
    let revealed = false;
    let timedOut = false;

    function handleAnswer(selected) {
      if (revealed || timedOut) return;
      clearTimer();
      revealed = true;
      const correct = selected === q.correctAnswer;
      const earnedXP = calculateXP(correct, state.streak);
      const newStreak = correct ? state.streak + 1 : 0;
      const newScore = correct ? state.score + 1 : state.score;
      state.streak = newStreak;
      state.maxStreak = Math.max(state.maxStreak, newStreak);
      state.score = newScore;
      state.xp += earnedXP;

      // Streak message
      const msg = getStreakMilestone(newStreak);
      if (msg) {
        const wrap = document.getElementById('streak-msg-wrap');
        if (wrap) { wrap.innerHTML = `<div class="streak-msg">${msg}</div>`; setTimeout(() => wrap.innerHTML = '', 2000); }
      }

      // Show option states
      q.options.forEach((opt, i) => {
        const btn = document.getElementById(`opt-${i}`);
        if (!btn) return;
        btn.disabled = true;
        if (opt === q.correctAnswer) {
          btn.classList.add('correct');
          btn.innerHTML = `✅ ${opt}`;
        } else if (opt === selected && opt !== q.correctAnswer) {
          btn.classList.add('wrong');
          btn.innerHTML = `❌ ${opt}`;
        } else {
          btn.classList.add('dimmed');
        }
      });

      // Explanation
      const expWrap = document.getElementById('explanation-wrap');
      if (expWrap) {
        expWrap.innerHTML = `<div class="quiz-explanation"><strong>Explanation:</strong> ${q.explanation}</div>`;
      }

      // Next question logic
      const isSurvival = state.mode === 'survival';
      const wrongCount = (state.idx + 1) - newScore;
      const survivalDead = isSurvival && !correct && wrongCount >= 3;
      const isLast = state.idx >= state.questions.length - 1;

      setTimeout(() => {
        if (isLast || survivalDead) finishQuiz();
        else { state.idx++; render(); }
      }, 1500);
    }

    function handleTimeout() {
      if (revealed) return;
      timedOut = true; revealed = true;
      clearTimer();
      // Mark all wrong
      q.options.forEach((opt, i) => {
        const btn = document.getElementById(`opt-${i}`);
        if (!btn) return;
        btn.disabled = true;
        if (opt === q.correctAnswer) btn.classList.add('correct');
        else btn.classList.add('dimmed');
      });
      const tw = document.getElementById('timeout-msg-wrap');
      if (tw) tw.innerHTML = `<div class="timeout-msg">⏰ Time's up!</div>`;
      const expWrap = document.getElementById('explanation-wrap');
      if (expWrap) expWrap.innerHTML = `<div class="quiz-explanation"><strong>Explanation:</strong> ${q.explanation}</div>`;
      setTimeout(() => {
        state.streak = 0;
        const isLast = state.idx >= state.questions.length - 1;
        if (isLast) finishQuiz();
        else { state.idx++; render(); }
      }, 1500);
    }

    // Wire option buttons
    document.querySelectorAll('.quiz-option').forEach(btn => {
      btn.addEventListener('click', () => {
        const opt = decodeURIComponent(btn.dataset.opt);
        handleAnswer(opt);
      });
    });

    // Timer
    if (cfg.timePerQuestion) {
      let timeLeft = cfg.timePerQuestion;
      const bar = document.getElementById('timer-bar');
      timerInterval = setInterval(() => {
        timeLeft--;
        if (bar) bar.style.width = `${(timeLeft / cfg.timePerQuestion) * 100}%`;
        if (timeLeft <= 0) { clearTimer(); handleTimeout(); }
      }, 1000);
    }
  }

  function finishQuiz() {
    clearTimer();
    const timeTaken = Math.round((Date.now() - state.startTime) / 1000);
    state.finalTime = timeTaken;
    const existing = getStoredBadges();
    const completed = getCompletedModes();
    const earned = getBadgesEarned(state.mode, state.score, state.questions.length, state.maxStreak, timeTaken, completed, existing);
    const allBadges = [...new Set([...existing, ...earned])];
    saveBadges(allBadges);
    saveCompletedMode(state.mode);
    state.newBadges = earned;
    state.phase = 'done';
    render();
  }

  // ── DONE ────────────────────────────────────────────────────────
  function renderDone() {
    const { score, questions, xp, maxStreak, finalTime, mode, newBadges } = state;
    const total = questions.length;
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    const mins = Math.floor(finalTime / 60);
    const secs = finalTime % 60;
    const grade = pct === 100 ? { emoji: '🏆', text: 'Perfect!', color: '#F59E0B' }
      : pct >= 80 ? { emoji: '⭐', text: 'Excellent!', color: '#10B981' }
      : pct >= 60 ? { emoji: '👍', text: 'Good job!', color: '#3B82F6' }
      : pct >= 40 ? { emoji: '📚', text: 'Keep studying!', color: '#8B5CF6' }
      : { emoji: '💪', text: 'Practice more!', color: '#EF4444' };

    const earnedBadges = getStoredBadges();
    const modeLabel = mode === 'speed' ? 'Speed Round' : mode;

    root.innerHTML = `
      <div class="scoreboard animate-fade-in">
        <div class="scoreboard-grade">
          <span class="grade-emoji">${grade.emoji}</span>
          <div class="grade-text" style="color:${grade.color}">${grade.text}</div>
          <div class="grade-mode">${modeLabel} mode complete</div>
        </div>
        <div class="stats-grid">
          ${[
            { label:'Score',      value:`${score} / ${total}`, icon:'🎯' },
            { label:'Accuracy',   value:`${pct}%`,             icon:'📊' },
            { label:'Best Streak',value:`${maxStreak}`,        icon:'🔥' },
            { label:'Time',       value:`${mins}m ${secs}s`,   icon:'⏱️' },
            { label:'XP Earned',  value:`+${xp}`,              icon:'✨' },
          ].map(({ label, value, icon }) => `
            <div class="stat-cell">
              <div class="stat-icon">${icon}</div>
              <div class="stat-value">${value}</div>
              <div class="stat-label">${label}</div>
            </div>`).join('')}
        </div>
        ${newBadges.length ? `
        <div class="new-badges-box">
          <div class="new-badges-title">🎉 New Badges Earned!</div>
          ${newBadges.map(id => {
            const badge = BADGES.find(b => b.id === id);
            return badge ? `<span class="new-badge-item">
              <span class="new-badge-emoji">${badge.emoji}</span>
              <div><div class="new-badge-name">${badge.name}</div><div class="new-badge-desc">${badge.description}</div></div>
            </span>` : '';
          }).join('')}
        </div>` : ''}
        ${earnedBadges.length ? `
        <div class="earned-badges-section">
          <div class="earned-badges-title">Your Badges</div>
          ${earnedBadges.map(id => {
            const badge = BADGES.find(b => b.id === id);
            return badge ? `<span class="earned-badge-icon" title="${badge.description}">${badge.emoji}</span>` : '';
          }).join('')}
        </div>` : ''}
        <div class="scoreboard-actions">
          <button class="btn btn-secondary btn-lg" id="quiz-home-btn" style="flex:1">← Home</button>
          <button class="btn btn-primary btn-lg" id="quiz-again-btn" style="flex:1">Play Again</button>
        </div>
      </div>
    `;

    document.getElementById('quiz-home-btn')?.addEventListener('click', () => { state.phase = 'home'; render(); });
    document.getElementById('quiz-again-btn')?.addEventListener('click', startQuiz);
  }

  render();
}


// ================================================================
//  PAGE 3: COMPARE
// ================================================================
function initCompare() {
  loadElements();
  initHeader();

  const root = document.getElementById('compare-root');
  if (!root) return;

  // Read URL params
  const params = new URLSearchParams(window.location.search);
  let elementA = params.get('a') ? ELEMENTS.find(e => e.symbol.toLowerCase() === params.get('a').toLowerCase()) ?? null : null;
  let elementB = params.get('b') ? ELEMENTS.find(e => e.symbol.toLowerCase() === params.get('b').toLowerCase()) ?? null : null;

  function render() {
    const infoA = elementA ? CATEGORY_INFO[elementA.category] : null;
    const infoB = elementB ? CATEGORY_INFO[elementB.category] : null;

    root.innerHTML = `
      <h1 class="compare-title">⇄ Compare Elements</h1>
      <p class="compare-desc">Select two elements to compare their properties side by side.</p>

      <div class="compare-pickers">
        ${renderPicker('a', 'Element A', elementA, infoA)}
        <button class="swap-btn" id="swap-btn" aria-label="Swap elements">⇄</button>
        ${renderPicker('b', 'Element B', elementB, infoB)}
      </div>

      ${(elementA || elementB) ? renderCompareTable(elementA, elementB, infoA, infoB) : `
        <div class="compare-empty">
          <div class="compare-empty-icon">⚗️</div>
          <div class="compare-empty-title">Search for two elements to compare</div>
          <div class="compare-empty-sub">Try comparing Hydrogen vs Helium, or Gold vs Silver.</div>
        </div>
      `}
    `;

    document.getElementById('swap-btn')?.addEventListener('click', () => {
      [elementA, elementB] = [elementB, elementA];
      render();
    });

    wirePicker('a', val => { elementA = val; render(); });
    wirePicker('b', val => { elementB = val; render(); });
  }

  function renderPicker(id, label, el, info) {
    return `
      <div class="compare-picker">
        <label class="picker-label" for="picker-input-${id}">${label}</label>
        <div class="picker-input-wrap">
          <input class="picker-input" id="picker-input-${id}" type="text" placeholder="Search element…" autocomplete="off" value="${el ? el.name : ''}"/>
          <div class="picker-dropdown hidden" id="picker-drop-${id}"></div>
        </div>
        ${el ? `
        <div class="picker-selected" style="background:${info.bg};border-color:${info.border}">
          <div class="picker-sel-symbol" style="color:${info.text}">${el.symbol}</div>
          <div>
            <div class="picker-sel-name" style="color:${info.text}">${el.name}</div>
            <div class="picker-sel-sub" style="color:${info.text}bb">#${el.atomicNumber} · ${info.label}</div>
          </div>
          <button class="picker-clear" data-picker="${id}" aria-label="Clear selection">✕</button>
        </div>` : ''}
      </div>
    `;
  }

  function wirePicker(id, onChange) {
    const input = document.getElementById(`picker-input-${id}`);
    const drop = document.getElementById(`picker-drop-${id}`);
    if (!input || !drop) return;

    const showResults = query => {
      if (!query.trim()) { drop.classList.add('hidden'); return; }
      const results = searchElements(ELEMENTS, query, 6);
      if (!results.length) { drop.classList.add('hidden'); return; }
      drop.innerHTML = results.map(el => {
        const info = CATEGORY_INFO[el.category];
        return `<div class="picker-drop-item" data-num="${el.atomicNumber}">
          <div class="picker-drop-symbol" style="background:${info.bg};color:${info.text}">${el.symbol}</div>
          <div>
            <div class="picker-drop-name">${el.name}</div>
            <div class="picker-drop-num">#${el.atomicNumber}</div>
          </div>
        </div>`;
      }).join('');
      drop.classList.remove('hidden');

      drop.querySelectorAll('.picker-drop-item').forEach(item => {
        item.addEventListener('mousedown', () => {
          const el = ELEMENTS.find(e => e.atomicNumber === parseInt(item.dataset.num, 10));
          if (el) { onChange(el); }
        });
      });
    };

    input.addEventListener('input', () => showResults(input.value));
    input.addEventListener('focus', () => { if (input.value.trim()) showResults(input.value); });
    input.addEventListener('blur', () => setTimeout(() => drop.classList.add('hidden'), 200));
    input.addEventListener('change', () => { if (!input.value.trim()) onChange(null); });

    // Clear button
    document.querySelector(`.picker-clear[data-picker="${id}"]`)?.addEventListener('click', () => {
      input.value = '';
      drop.classList.add('hidden');
      onChange(null);
    });
  }

  function renderCompareTable(a, b, infoA, infoB) {
    const PROPS = [
      { label: 'Atomic Number',     getValue: e => String(e.atomicNumber),               getNum: e => e.atomicNumber },
      { label: 'Atomic Mass (u)',    getValue: e => e.atomicMass.toFixed(3),              getNum: e => e.atomicMass },
      { label: 'Period',             getValue: e => String(e.period),                     getNum: e => e.period },
      { label: 'Group',              getValue: e => e.group ? String(e.group) : 'N/A',   getNum: e => e.group },
      { label: 'Block',              getValue: e => e.block.toUpperCase(),                getNum: () => null },
      { label: 'Category',           getValue: e => CATEGORY_INFO[e.category].label,     getNum: () => null },
      { label: 'State',              getValue: e => e.state,                              getNum: () => null },
      { label: 'Electronegativity',  getValue: e => formatElectronegativity(e.electronegativity), getNum: e => e.electronegativity },
      { label: 'Ionization Energy',  getValue: e => formatIonizationEnergy(e.ionizationEnergy),   getNum: e => e.ionizationEnergy },
      { label: 'Melting Point (K)',  getValue: e => e.meltingPoint ? `${e.meltingPoint} K` : 'N/A', getNum: e => e.meltingPoint },
      { label: 'Boiling Point (K)',  getValue: e => e.boilingPoint ? `${e.boilingPoint} K` : 'N/A', getNum: e => e.boilingPoint },
      { label: 'Density',            getValue: e => formatDensity(e.density),            getNum: e => e.density },
      { label: 'Electron Shells',    getValue: e => e.electronShells.join(', '),         getNum: e => e.electronShells.length },
      { label: 'Oxidation States',   getValue: e => formatOxidationStates(e.oxidationStates), getNum: () => null },
    ];

    const headerA = a ? `<div class="compare-header-symbol" style="color:${infoA.text}">${a.symbol}</div><div class="compare-header-name" style="color:${infoA.text}cc">${a.name}</div>` : '<div style="color:var(--text-muted);font-style:italic;font-size:0.875rem">Select element</div>';
    const headerB = b ? `<div class="compare-header-symbol" style="color:${infoB.text}">${b.symbol}</div><div class="compare-header-name" style="color:${infoB.text}cc">${b.name}</div>` : '<div style="color:var(--text-muted);font-style:italic;font-size:0.875rem">Select element</div>';

    const rows = PROPS.map(({ label, getValue, getNum }) => {
      const valA = a ? getNum(a) : null;
      const valB = b ? getNum(b) : null;
      const maxVal = Math.max(valA ?? 0, valB ?? 0);
      const aHigher = valA !== null && valB !== null && valA > valB;
      const bHigher = valA !== null && valB !== null && valB > valA;

      const cellA = `<div class="compare-cell ${aHigher ? 'highlighted' : ''}">
        <span class="compare-cell-val ${aHigher ? 'higher' : ''}">${a ? getValue(a) : '—'}</span>
        ${valA !== null && maxVal > 0 ? `<div class="compare-bar-track"><div class="compare-bar-fill" style="width:${(valA/maxVal)*100}%"></div></div>` : ''}
      </div>`;
      const cellB = `<div class="compare-cell ${bHigher ? 'highlighted' : ''}">
        <span class="compare-cell-val ${bHigher ? 'higher' : ''}">${b ? getValue(b) : '—'}</span>
        ${valB !== null && maxVal > 0 ? `<div class="compare-bar-track"><div class="compare-bar-fill" style="width:${(valB/maxVal)*100}%"></div></div>` : ''}
      </div>`;

      return `<div class="compare-row">
        <div class="compare-prop-label">${label}</div>
        ${cellA}${cellB}
      </div>`;
    }).join('');

    return `
      <div class="compare-table">
        <div class="compare-header">
          <div class="compare-header-prop">Property</div>
          <div class="compare-header-el" style="background:${infoA?.bg ?? 'var(--bg-secondary)'}">${headerA}</div>
          <div class="compare-header-el" style="background:${infoB?.bg ?? 'var(--bg-secondary)'}">${headerB}</div>
        </div>
        ${rows}
      </div>`;
  }

  render();
}
