/* ========================================
   CalorieFlow — Application Logic
   ======================================== */

(function () {
  'use strict';

  /* ---------- Constants ---------- */
  const STORAGE_KEYS = {
    entries: 'calorieflow_entries',
    settings: 'calorieflow_settings',
  };

  const CATEGORY_EMOJIS = {
    breakfast: '🍳',
    lunch: '🥗',
    dinner: '🍲',
    snack: '🍎',
    exercise: '🏃',
  };

  const CATEGORY_LABELS = {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snack: 'Snack',
    exercise: 'Exercise',
  };

  const DEFAULT_SETTINGS = {
    dailyGoal: 2000,
    proteinGoal: 150,
    carbsGoal: 250,
    fatGoal: 65,
  };

  /* ---------- State ---------- */
  let settings = loadSettings();
  let editingId = null;
  let weekOffset = 0;
  let activeCategory = 'all';

  /* ---------- DOM References ---------- */
  const $ = (id) => document.getElementById(id);

  const dom = {
    ringProgress: $('ring-progress'),
    ringRemaining: $('ring-remaining'),
    totalConsumed: $('total-consumed'),
    dailyGoalDisplay: $('daily-goal-display'),
    totalBurned: $('total-burned'),
    nutrientProtein: $('nutrient-protein'),
    nutrientCarbs: $('nutrient-carbs'),
    nutrientFat: $('nutrient-fat'),
    barProtein: $('bar-protein'),
    barCarbs: $('bar-carbs'),
    barFat: $('bar-fat'),
    mealList: $('meal-list'),
    emptyState: $('empty-state'),
    modalOverlay: $('modal-overlay'),
    modalTitle: $('modal-title'),
    modalClose: $('modal-close'),
    entryForm: $('entry-form'),
    entryName: $('entry-name'),
    entryCalories: $('entry-calories'),
    entryCategory: $('entry-category'),
    entryProtein: $('entry-protein'),
    entryCarbs: $('entry-carbs'),
    entryFat: $('entry-fat'),
    formSubmitBtn: $('form-submit-btn'),
    openAddModal: $('open-add-modal'),
    confirmOverlay: $('confirm-overlay'),
    confirmTitle: $('confirm-title'),
    confirmMessage: $('confirm-message'),
    confirmCancel: $('confirm-cancel'),
    confirmOk: $('confirm-ok'),
    toastContainer: $('toast-container'),
    chartBars: $('chart-bars'),
    chartLabels: $('chart-labels'),
    weekLabel: $('week-label'),
    prevWeek: $('prev-week'),
    nextWeek: $('next-week'),
    statAvg: $('stat-avg'),
    statHighest: $('stat-highest'),
    statLowest: $('stat-lowest'),
    statStreak: $('stat-streak'),
    historyLog: $('history-log'),
    settingGoal: $('setting-goal'),
    settingProteinGoal: $('setting-protein-goal'),
    settingCarbsGoal: $('setting-carbs-goal'),
    settingFatGoal: $('setting-fat-goal'),
    btnExport: $('btn-export'),
    btnClearData: $('btn-clear-data'),
  };

  /* ---------- SVG Gradient for Ring ---------- */
  (function addRingGradient() {
    const svg = $('calorie-ring-svg');
    const defsMarkup = '<defs><linearGradient id="ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7c5cfc"/><stop offset="100%" stop-color="#4ce0b3"/></linearGradient></defs>';
    const parser = new DOMParser();
    const svgDoc = parser.parseFromString(
      '<svg xmlns="http://www.w3.org/2000/svg">' + defsMarkup + '</svg>',
      'image/svg+xml'
    );
    const defs = svgDoc.documentElement.firstChild;
    svg.insertBefore(document.importNode(defs, true), svg.firstChild);
  })();

  /* ========================================
     DATA LAYER (LocalStorage)
     ======================================== */
  function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function getDateKey(date) {
    return date.toISOString().slice(0, 10);
  }

  function loadAllEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.entries);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveAllEntries(allEntries) {
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(allEntries));
  }

  function getEntriesForDate(dateKey) {
    const all = loadAllEntries();
    return all[dateKey] || [];
  }

  function getTodayEntries() {
    return getEntriesForDate(getTodayKey());
  }

  function saveTodayEntries(entries) {
    const all = loadAllEntries();
    all[getTodayKey()] = entries;
    saveAllEntries(all);
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.settings);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }

  /* ---------- Validation ---------- */
  function sanitizeString(str) {
    if (typeof str !== 'string') return '';
    return str.trim().slice(0, 100);
  }

  function clampNumber(val, min, max) {
    const num = Number(val);
    if (isNaN(num)) return min;
    return Math.max(min, Math.min(max, num));
  }

  /* ========================================
     RENDERING — DASHBOARD
     ======================================== */
  function renderDashboard() {
    const entries = getTodayEntries();

    let consumed = 0;
    let burned = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;

    entries.forEach((e) => {
      if (e.category === 'exercise') {
        burned += e.calories;
      } else {
        consumed += e.calories;
      }
      protein += e.protein || 0;
      carbs += e.carbs || 0;
      fat += e.fat || 0;
    });

    const net = consumed - burned;
    const remaining = Math.max(0, settings.dailyGoal - net);
    const progress = Math.min(1, net / settings.dailyGoal);

    // Ring
    const circumference = 2 * Math.PI * 88; // ~553
    dom.ringProgress.style.strokeDashoffset = circumference * (1 - progress);

    // Numbers
    dom.ringRemaining.textContent = remaining.toLocaleString();
    dom.totalConsumed.textContent = consumed.toLocaleString();
    dom.dailyGoalDisplay.textContent = settings.dailyGoal.toLocaleString();
    dom.totalBurned.textContent = burned.toLocaleString();

    // Nutrients
    dom.nutrientProtein.textContent = protein + 'g';
    dom.nutrientCarbs.textContent = carbs + 'g';
    dom.nutrientFat.textContent = fat + 'g';

    const proteinPct = settings.proteinGoal > 0 ? Math.min(100, (protein / settings.proteinGoal) * 100) : 0;
    const carbsPct = settings.carbsGoal > 0 ? Math.min(100, (carbs / settings.carbsGoal) * 100) : 0;
    const fatPct = settings.fatGoal > 0 ? Math.min(100, (fat / settings.fatGoal) * 100) : 0;

    dom.barProtein.style.width = proteinPct + '%';
    dom.barCarbs.style.width = carbsPct + '%';
    dom.barFat.style.width = fatPct + '%';

    renderMealList(entries);
  }

  function renderMealList(entries) {
    dom.mealList.replaceChildren();

    const filtered =
      activeCategory === 'all'
        ? entries
        : entries.filter((e) => e.category === activeCategory);

    if (filtered.length === 0) {
      dom.emptyState.classList.add('visible');
      return;
    }
    dom.emptyState.classList.remove('visible');

    filtered.forEach((entry) => {
      const item = document.createElement('div');
      item.className = 'meal-item';

      // Emoji
      const emoji = document.createElement('div');
      emoji.className = 'meal-emoji ' + entry.category;
      emoji.textContent = CATEGORY_EMOJIS[entry.category] || '🍽️';

      // Details
      const details = document.createElement('div');
      details.className = 'meal-details';

      const name = document.createElement('div');
      name.className = 'meal-name';
      name.textContent = entry.name;

      const meta = document.createElement('div');
      meta.className = 'meal-meta';

      const metaParts = [];
      if (entry.protein) metaParts.push('P: ' + entry.protein + 'g');
      if (entry.carbs) metaParts.push('C: ' + entry.carbs + 'g');
      if (entry.fat) metaParts.push('F: ' + entry.fat + 'g');
      meta.textContent =
        CATEGORY_LABELS[entry.category] + (metaParts.length ? ' · ' + metaParts.join(' · ') : '');

      details.appendChild(name);
      details.appendChild(meta);

      // Calories
      const cals = document.createElement('div');
      cals.className = 'meal-calories' + (entry.category === 'exercise' ? ' exercise' : '');
      cals.textContent =
        (entry.category === 'exercise' ? '-' : '+') + entry.calories;

      // Actions
      const actions = document.createElement('div');
      actions.className = 'meal-actions';

      const editBtn = document.createElement('button');
      editBtn.className = 'meal-action-btn edit';
      editBtn.textContent = '✏️';
      editBtn.setAttribute('aria-label', 'Edit entry');
      editBtn.addEventListener('click', () => openEditModal(entry.id));

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'meal-action-btn delete';
      deleteBtn.textContent = '🗑️';
      deleteBtn.setAttribute('aria-label', 'Delete entry');
      deleteBtn.addEventListener('click', () => deleteEntry(entry.id));

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);

      item.appendChild(emoji);
      item.appendChild(details);
      item.appendChild(cals);
      item.appendChild(actions);

      dom.mealList.appendChild(item);
    });
  }

  /* ========================================
     RENDERING — HISTORY
     ======================================== */
  function renderHistory() {
    const allEntries = loadAllEntries();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Calculate week start (Monday)
    const currentDay = today.getDay();
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() + mondayOffset + weekOffset * 7);

    // Week label
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    const formatShort = (d) =>
      d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    if (weekOffset === 0) {
      dom.weekLabel.textContent = 'This Week';
    } else if (weekOffset === -1) {
      dom.weekLabel.textContent = 'Last Week';
    } else {
      dom.weekLabel.textContent = formatShort(weekStart) + ' – ' + formatShort(weekEnd);
    }

    // Chart data
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dayData = [];
    let maxCal = settings.dailyGoal;

    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      const key = getDateKey(d);
      const dayEntries = allEntries[key] || [];
      let consumed = 0;
      let burned = 0;
      let count = 0;

      dayEntries.forEach((e) => {
        if (e.category === 'exercise') {
          burned += e.calories;
        } else {
          consumed += e.calories;
        }
        count++;
      });

      const net = consumed - burned;
      if (net > maxCal) maxCal = net;

      const isToday = key === getTodayKey();
      dayData.push({ key, net, consumed, burned, count, name: dayNames[i], isToday });
    }

    // Render chart bars
    dom.chartBars.replaceChildren();
    dom.chartLabels.replaceChildren();

    dayData.forEach((d) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'chart-bar-wrapper';

      const bar = document.createElement('div');
      bar.className = 'chart-bar';
      if (d.isToday) bar.classList.add('today');
      if (d.net > settings.dailyGoal) bar.classList.add('over-goal');

      const heightPct = maxCal > 0 ? Math.max(2, (d.net / maxCal) * 100) : 2;
      bar.style.height = heightPct + '%';

      const val = document.createElement('span');
      val.className = 'chart-bar-value';
      val.textContent = d.net > 0 ? d.net : '';
      bar.appendChild(val);

      wrapper.appendChild(bar);
      dom.chartBars.appendChild(wrapper);

      const label = document.createElement('span');
      label.className = 'chart-label' + (d.isToday ? ' today' : '');
      label.textContent = d.name;
      dom.chartLabels.appendChild(label);
    });

    // Stats
    const activeDays = dayData.filter((d) => d.net > 0);
    const totalCals = activeDays.reduce((sum, d) => sum + d.net, 0);
    const avg = activeDays.length > 0 ? Math.round(totalCals / activeDays.length) : 0;
    const highest = activeDays.length > 0 ? Math.max(...activeDays.map((d) => d.net)) : 0;
    const lowest = activeDays.length > 0 ? Math.min(...activeDays.map((d) => d.net)) : 0;

    dom.statAvg.textContent = avg.toLocaleString();
    dom.statHighest.textContent = highest.toLocaleString();
    dom.statLowest.textContent = lowest.toLocaleString();

    // Streak calculation
    const streak = calculateStreak(allEntries);
    dom.statStreak.textContent = streak;

    // History log
    dom.historyLog.replaceChildren();
    const sortedDays = [...dayData].reverse();

    sortedDays.forEach((d) => {
      if (d.count === 0) return;

      const row = document.createElement('div');
      row.className = 'history-day';

      const info = document.createElement('div');
      info.className = 'history-day-info';

      const date = document.createElement('span');
      date.className = 'history-day-date';
      const dateObj = new Date(d.key + 'T12:00:00');
      date.textContent = dateObj.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

      const count = document.createElement('span');
      count.className = 'history-day-count';
      count.textContent = d.count + ' entr' + (d.count === 1 ? 'y' : 'ies');

      info.appendChild(date);
      info.appendChild(count);

      const cals = document.createElement('span');
      cals.className = 'history-day-cals';
      cals.classList.add(d.net <= settings.dailyGoal ? 'under' : 'over');
      cals.textContent = d.net.toLocaleString() + ' cal';

      row.appendChild(info);
      row.appendChild(cals);
      dom.historyLog.appendChild(row);
    });
  }

  function calculateStreak(allEntries) {
    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const d = new Date(today);

    while (true) {
      const key = getDateKey(d);
      const dayEntries = allEntries[key] || [];
      if (dayEntries.length === 0) break;
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  /* ========================================
     MODAL — ADD/EDIT
     ======================================== */
  function openAddModal() {
    editingId = null;
    dom.modalTitle.textContent = 'Add Entry';
    dom.formSubmitBtn.textContent = 'Add Entry';
    dom.entryForm.reset();
    dom.modalOverlay.classList.add('visible');
    dom.entryName.focus();
  }

  function openEditModal(id) {
    const entries = getTodayEntries();
    const entry = entries.find((e) => e.id === id);
    if (!entry) return;

    editingId = id;
    dom.modalTitle.textContent = 'Edit Entry';
    dom.formSubmitBtn.textContent = 'Save Changes';

    dom.entryName.value = entry.name;
    dom.entryCalories.value = entry.calories;
    dom.entryCategory.value = entry.category;
    dom.entryProtein.value = entry.protein || '';
    dom.entryCarbs.value = entry.carbs || '';
    dom.entryFat.value = entry.fat || '';

    dom.modalOverlay.classList.add('visible');
    dom.entryName.focus();
  }

  function closeModal() {
    dom.modalOverlay.classList.remove('visible');
    editingId = null;
  }

  function handleFormSubmit(e) {
    e.preventDefault();

    const name = sanitizeString(dom.entryName.value);
    if (!name) {
      showToast('Please enter a name', 'error');
      return;
    }

    const calories = clampNumber(dom.entryCalories.value, 0, 50000);
    const category = ['breakfast', 'lunch', 'dinner', 'snack', 'exercise'].includes(dom.entryCategory.value)
      ? dom.entryCategory.value
      : 'snack';
    const protein = clampNumber(dom.entryProtein.value, 0, 1000);
    const carbs = clampNumber(dom.entryCarbs.value, 0, 1000);
    const fat = clampNumber(dom.entryFat.value, 0, 1000);

    const entries = getTodayEntries();

    if (editingId) {
      const idx = entries.findIndex((e) => e.id === editingId);
      if (idx !== -1) {
        entries[idx] = {
          ...entries[idx],
          name,
          calories,
          category,
          protein,
          carbs,
          fat,
        };
      }
      showToast('Entry updated', 'success');
    } else {
      entries.push({
        id: generateId(),
        name,
        calories,
        category,
        protein,
        carbs,
        fat,
        time: Date.now(),
      });
      showToast('Entry added', 'success');
    }

    saveTodayEntries(entries);
    closeModal();
    renderDashboard();
    renderHistory();
  }

  function deleteEntry(id) {
    showConfirm('Delete Entry', 'Are you sure you want to delete this entry?', () => {
      let entries = getTodayEntries();
      entries = entries.filter((e) => e.id !== id);
      saveTodayEntries(entries);
      renderDashboard();
      renderHistory();
      showToast('Entry deleted', 'success');
    });
  }

  /* ========================================
     CONFIRM MODAL
     ======================================== */
  let confirmCallback = null;

  function showConfirm(title, message, onConfirm) {
    dom.confirmTitle.textContent = title;
    dom.confirmMessage.textContent = message;
    confirmCallback = onConfirm;
    dom.confirmOverlay.classList.add('visible');
  }

  function closeConfirm() {
    dom.confirmOverlay.classList.remove('visible');
    confirmCallback = null;
  }

  /* ========================================
     TOAST
     ======================================== */
  function showToast(message, type) {
    const toast = document.createElement('div');
    toast.className = 'toast ' + (type || '');
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 3000);
  }

  /* ========================================
     SETTINGS
     ======================================== */
  function initSettings() {
    dom.settingGoal.value = settings.dailyGoal;
    dom.settingProteinGoal.value = settings.proteinGoal;
    dom.settingCarbsGoal.value = settings.carbsGoal;
    dom.settingFatGoal.value = settings.fatGoal;
  }

  function handleSettingChange() {
    settings.dailyGoal = clampNumber(dom.settingGoal.value, 500, 10000);
    settings.proteinGoal = clampNumber(dom.settingProteinGoal.value, 0, 500);
    settings.carbsGoal = clampNumber(dom.settingCarbsGoal.value, 0, 800);
    settings.fatGoal = clampNumber(dom.settingFatGoal.value, 0, 300);

    saveSettings();
    renderDashboard();
    renderHistory();
  }

  function exportData() {
    const data = {
      settings,
      entries: loadAllEntries(),
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'calorieflow-export-' + getTodayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Data exported', 'success');
  }

  function clearAllData() {
    showConfirm(
      'Clear All Data',
      'This will permanently delete all your entries and reset settings. This cannot be undone.',
      () => {
        localStorage.removeItem(STORAGE_KEYS.entries);
        localStorage.removeItem(STORAGE_KEYS.settings);
        settings = { ...DEFAULT_SETTINGS };
        initSettings();
        renderDashboard();
        renderHistory();
        showToast('All data cleared', 'success');
      }
    );
  }

  /* ========================================
     NAVIGATION
     ======================================== */
  function switchView(viewName) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));

    const targetView = document.getElementById('view-' + viewName);
    const targetBtn = document.querySelector('.nav-btn[data-view="' + viewName + '"]');

    if (targetView) targetView.classList.add('active');
    if (targetBtn) targetBtn.classList.add('active');

    if (viewName === 'history') renderHistory();
  }

  /* ========================================
     UTILITIES
     ======================================== */
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ========================================
     EVENT BINDING
     ======================================== */
  function init() {
    // Navigation
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        if (view) switchView(view);
      });
    });

    // Meal category tabs
    document.querySelectorAll('.meal-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.meal-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        activeCategory = tab.getAttribute('data-category');
        renderDashboard();
      });
    });

    // Add modal
    dom.openAddModal.addEventListener('click', openAddModal);
    dom.modalClose.addEventListener('click', closeModal);
    dom.modalOverlay.addEventListener('click', (e) => {
      if (e.target === dom.modalOverlay) closeModal();
    });
    dom.entryForm.addEventListener('submit', handleFormSubmit);

    // Confirm modal
    dom.confirmCancel.addEventListener('click', closeConfirm);
    dom.confirmOk.addEventListener('click', () => {
      if (confirmCallback) confirmCallback();
      closeConfirm();
    });
    dom.confirmOverlay.addEventListener('click', (e) => {
      if (e.target === dom.confirmOverlay) closeConfirm();
    });

    // Settings
    dom.settingGoal.addEventListener('change', handleSettingChange);
    dom.settingProteinGoal.addEventListener('change', handleSettingChange);
    dom.settingCarbsGoal.addEventListener('change', handleSettingChange);
    dom.settingFatGoal.addEventListener('change', handleSettingChange);
    dom.btnExport.addEventListener('click', exportData);
    dom.btnClearData.addEventListener('click', clearAllData);

    // History nav
    dom.prevWeek.addEventListener('click', () => {
      weekOffset--;
      renderHistory();
    });
    dom.nextWeek.addEventListener('click', () => {
      if (weekOffset < 0) {
        weekOffset++;
        renderHistory();
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal();
        closeConfirm();
      }
    });

    // Initial render
    initSettings();
    renderDashboard();
    renderHistory();
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
