(() => {
  "use strict";

  const STORAGE_KEY = "kandang_ayam_data_v1";

  const CATEGORY_META = {
    egg: {
      title: "Catat Hasil Telur",
      emoji: "🥚",
      amountLabel: "Jumlah Telur",
      suffix: "butir",
      presets: ["Panen Pagi", "Panen Sore", "Telur Retak / Sortir"],
      hasSecondary: true,
      secondaryLabel: "Berat (Opsional)",
      secondarySuffix: "kg"
    },
    feed: {
      title: "Catat Stok Pakan",
      emoji: "🌾",
      modes: [
        { value: "out", label: "Pakai Pakan (-)", isDanger: true },
        { value: "in", label: "Tambah / Beli (+)", isDanger: false }
      ],
      amountLabel: "Berat Pakan",
      suffix: "kg",
      presets: ["Pakan Layer / Petelur", "Pakan BR1 / Starter", "Jagung Giling", "Konsentrat"],
      hasSakHelper: true
    },
    chicken: {
      title: "Catat Jumlah Ayam",
      emoji: "🐔",
      modes: [
        { value: "in", label: "Ayam Masuk (+)", isDanger: false },
        { value: "out", label: "Mati / Jual (-)", isDanger: true }
      ],
      amountLabel: "Jumlah Ayam",
      suffix: "ekor",
      presetsIn: ["Beli Bibit / DOC", "Ayam Pullet Masuk", "Tambahan Baru"],
      presetsOut: ["Ayam Mati", "Jual Ayam Afkir", "Jual Ayam Potong"]
    },
    income: {
      title: "Catat Pemasukan",
      emoji: "💰",
      amountLabel: "Jumlah Uang Masuk",
      prefix: "Rp",
      presets: ["Jual Telur", "Jual Ayam Afkir", "Jual Pupuk Kandang", "Pemasukan Lainnya"]
    },
    expense: {
      title: "Catat Pengeluaran",
      emoji: "💸",
      amountLabel: "Jumlah Uang Keluar",
      prefix: "Rp",
      presets: ["Beli Pakan", "Vitamin & Obat", "Listrik & Air", "Upah / Tenaga", "Perawatan Kandang", "Beli Bibit Ayam"]
    }
  };

  const defaultState = {
    settings: {
      coopName: "Kandang Ayam",
      lowFeedThreshold: 50,
      isDemo: false,
      lastSavedAt: null
    },
    records: []
  };

  let state = loadState();
  let currentView = "coop"; // 'coop' | 'finance'
  let currentFinanceTab = "daily"; // 'daily' | 'monthly'
  let currentFilter = "all"; // 'all' | 'egg' | 'feed' | 'chicken'
  let currentPeriod = "month"; // 'today' | 'month' | 'all'
  let selectedDailyDate = getTodayISO();
  let selectedMonth = getCurrentMonthPrefix();
  let toastTimer = null;

  // DOM Elements
  const els = {
    coopTitle: document.getElementById("coopTitle"),
    demoBadge: document.getElementById("demoBadge"),
    quickDemoBtn: document.getElementById("quickDemoBtn"),
    todayLabel: document.getElementById("todayLabel"),
    feedAlertBanner: document.getElementById("feedAlertBanner"),
    feedAlertText: document.getElementById("feedAlertText"),
    feedBadge: document.getElementById("feedBadge"),
    feedStockValue: document.getElementById("feedStockValue"),
    feedStockSub: document.getElementById("feedStockSub"),
    chickenCountValue: document.getElementById("chickenCountValue"),
    chickenSub: document.getElementById("chickenSub"),
    eggTodayValue: document.getElementById("eggTodayValue"),
    eggSub: document.getElementById("eggSub"),
    balanceLabel: document.getElementById("balanceLabel"),
    balanceValue: document.getElementById("balanceValue"),
    balanceSub: document.getElementById("balanceSub"),

    // Folder views
    coopView: document.getElementById("coopView"),
    financeView: document.getElementById("financeView"),
    recordList: document.getElementById("recordList"),
    emptyState: document.getElementById("emptyState"),
    dockFinanceBtn: document.getElementById("dockFinanceBtn"),

    // Finance Folder Elements
    financeDailyPanel: document.getElementById("financeDailyPanel"),
    financeMonthlyPanel: document.getElementById("financeMonthlyPanel"),
    dailyReportDate: document.getElementById("dailyReportDate"),
    dailyDateLabel: document.getElementById("dailyDateLabel"),
    dailyIncomeValue: document.getElementById("dailyIncomeValue"),
    dailyExpenseValue: document.getElementById("dailyExpenseValue"),
    dailyBalanceValue: document.getElementById("dailyBalanceValue"),
    dailyCountLabel: document.getElementById("dailyCountLabel"),
    dailyFinanceList: document.getElementById("dailyFinanceList"),
    dailyEmptyState: document.getElementById("dailyEmptyState"),

    monthlyReportMonth: document.getElementById("monthlyReportMonth"),
    monthlyLabel: document.getElementById("monthlyLabel"),
    monthlyIncomeValue: document.getElementById("monthlyIncomeValue"),
    monthlyExpenseValue: document.getElementById("monthlyExpenseValue"),
    monthlyBalanceValue: document.getElementById("monthlyBalanceValue"),
    financeBarIncome: document.getElementById("financeBarIncome"),
    financeNote: document.getElementById("financeNote"),
    monthlyDailyRecapList: document.getElementById("monthlyDailyRecapList"),
    monthlyEmptyState: document.getElementById("monthlyEmptyState"),
    allMonthsSection: document.getElementById("allMonthsSection"),
    allMonthsRecapList: document.getElementById("allMonthsRecapList"),

    // Entry Modal
    entryModal: document.getElementById("entryModal"),
    modalTitle: document.getElementById("modalTitle"),
    entryForm: document.getElementById("entryForm"),
    entryId: document.getElementById("entryId"),
    entryCategory: document.getElementById("entryCategory"),
    modeGroup: document.getElementById("modeGroup"),
    modeLabel: document.getElementById("modeLabel"),
    modeButtons: document.getElementById("modeButtons"),
    entryMode: document.getElementById("entryMode"),
    presetGroup: document.getElementById("presetGroup"),
    presetLabel: document.getElementById("presetLabel"),
    presetChips: document.getElementById("presetChips"),
    titleGroup: document.getElementById("titleGroup"),
    titleLabel: document.getElementById("titleLabel"),
    entryTitle: document.getElementById("entryTitle"),
    amountGroup: document.getElementById("amountGroup"),
    amountLabel: document.getElementById("amountLabel"),
    amountPrefix: document.getElementById("amountPrefix"),
    amountSuffix: document.getElementById("amountSuffix"),
    entryAmount: document.getElementById("entryAmount"),
    amountPreview: document.getElementById("amountPreview"),
    sakHelperRow: document.getElementById("sakHelperRow"),
    secondaryAmountGroup: document.getElementById("secondaryAmountGroup"),
    secondaryAmountLabel: document.getElementById("secondaryAmountLabel"),
    secondarySuffix: document.getElementById("secondarySuffix"),
    entrySecondaryAmount: document.getElementById("entrySecondaryAmount"),
    formRow: document.querySelector(".form-row"),
    entryDate: document.getElementById("entryDate"),
    entryNote: document.getElementById("entryNote"),
    formError: document.getElementById("formError"),

    // Save Modal
    saveModal: document.getElementById("saveModal"),
    lastSavedText: document.getElementById("lastSavedText"),
    saveStateBadge: document.getElementById("saveStateBadge"),

    // Settings Modal
    settingsModal: document.getElementById("settingsModal"),
    settingsForm: document.getElementById("settingsForm"),
    settingCoopName: document.getElementById("settingCoopName"),
    settingLowFeed: document.getElementById("settingLowFeed"),
    importJsonInput: document.getElementById("importJsonInput"),

    toast: document.getElementById("toast")
  };

  function getTodayISO(offsetDays = 0) {
    const now = new Date();
    now.setDate(now.getDate() + offsetDays);
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getCurrentMonthPrefix() {
    return getTodayISO().slice(0, 7);
  }

  function formatNumber(num) {
    return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(num);
  }

  function formatRupiah(num) {
    const abs = Math.abs(Math.round(num));
    const formatted = new Intl.NumberFormat("id-ID").format(abs);
    return num < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
  }

  function formatDateID(isoDate) {
    if (!isoDate) return "";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric"
    }).format(date);
  }

  function formatMonthID(ym) {
    if (!ym) return "";
    const parts = ym.split("-");
    if (parts.length !== 2) return ym;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    return new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric"
    }).format(date);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredCloneCompat(defaultState);
      const parsed = JSON.parse(raw);
      return {
        settings: {
          coopName: parsed?.settings?.coopName || "Kandang Ayam",
          lowFeedThreshold: Number.isFinite(Number(parsed?.settings?.lowFeedThreshold))
            ? Number(parsed.settings.lowFeedThreshold)
            : 50,
          isDemo: Boolean(parsed?.settings?.isDemo),
          lastSavedAt: parsed?.settings?.lastSavedAt || null
        },
        records: Array.isArray(parsed?.records) ? parsed.records : []
      };
    } catch {
      return structuredCloneCompat(defaultState);
    }
  }

  function saveState() {
    try {
      state.settings.lastSavedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      updateSaveStatusUI();
    } catch {
      showToast("Gagal menyimpan ke penyimpanan browser");
    }
  }

  function formatSavedTime(iso) {
    if (!iso) return "Data otomatis tersimpan di browser ini.";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Data otomatis tersimpan di browser ini.";
    const timeStr = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    }).format(d);
    return `Terakhir disimpan: ${timeStr}`;
  }

  function updateSaveStatusUI() {
    if (!els.lastSavedText) return;
    els.lastSavedText.textContent = formatSavedTime(state.settings.lastSavedAt);
    els.saveStateBadge.textContent = state.records.length > 0 ? `${state.records.length} catatan` : "Siap";
  }

  function structuredCloneCompat(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 2600);
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function createSampleRecords() {
    const today = getTodayISO();
    const yesterday = getTodayISO(-1);
    const now = Date.now();
    return [
      { id: generateId(), category: "chicken", mode: "in", title: "Ayam Pullet Masuk", amount: 200, secondaryAmount: 0, date: yesterday, note: "Kandang A", createdAt: now - 9000 },
      { id: generateId(), category: "feed", mode: "in", title: "Pakan Layer / Petelur", amount: 150, secondaryAmount: 0, date: yesterday, note: "3 sak", createdAt: now - 8000 },
      { id: generateId(), category: "expense", mode: "", title: "Beli Pakan", amount: 1125000, secondaryAmount: 0, date: yesterday, note: "3 sak pakan", createdAt: now - 7000 },
      { id: generateId(), category: "income", mode: "", title: "Jual Telur", amount: 720000, secondaryAmount: 0, date: yesterday, note: "Penjualan kemarin", createdAt: now - 6000 },
      { id: generateId(), category: "feed", mode: "out", title: "Pakan Layer / Petelur", amount: 22, secondaryAmount: 0, date: today, note: "Pagi & sore", createdAt: now - 3000 },
      { id: generateId(), category: "egg", mode: "", title: "Panen Pagi", amount: 175, secondaryAmount: 10.5, date: today, note: "Telur utuh bagus", createdAt: now - 2000 },
      { id: generateId(), category: "expense", mode: "", title: "Vitamin & Obat", amount: 85000, secondaryAmount: 0, date: today, note: "Vitamin air minum", createdAt: now - 1500 },
      { id: generateId(), category: "income", mode: "", title: "Jual Telur", amount: 815000, secondaryAmount: 0, date: today, note: "Penjualan hari ini", createdAt: now - 1000 }
    ];
  }

  // Calculations
  function computeTotals() {
    const today = getTodayISO();
    const monthPrefix = getCurrentMonthPrefix();

    let feedKg = 0;
    let chickenCount = 0;
    let chickenInTotal = 0;
    let chickenOutTotal = 0;

    let eggTodayButir = 0;
    let eggTodayKg = 0;
    let eggMonthButir = 0;

    let monthIncome = 0;
    let monthExpense = 0;

    for (const r of state.records) {
      const amount = Number(r.amount) || 0;
      const sec = Number(r.secondaryAmount) || 0;

      if (r.category === "feed") {
        feedKg += r.mode === "in" ? amount : -amount;
      } else if (r.category === "chicken") {
        if (r.mode === "in") {
          chickenCount += amount;
          chickenInTotal += amount;
        } else {
          chickenCount -= amount;
          chickenOutTotal += amount;
        }
      } else if (r.category === "egg") {
        if (r.date === today) {
          eggTodayButir += amount;
          eggTodayKg += sec;
        }
        if (r.date && r.date.startsWith(monthPrefix)) {
          eggMonthButir += amount;
        }
      } else if (r.category === "income" || r.category === "expense") {
        if (r.date && r.date.startsWith(monthPrefix)) {
          if (r.category === "income") monthIncome += amount;
          else monthExpense += amount;
        }
      }
    }

    return {
      feedKg: Math.max(0, feedKg),
      chickenCount: Math.max(0, chickenCount),
      chickenInTotal,
      chickenOutTotal,
      eggTodayButir,
      eggTodayKg,
      eggMonthButir,
      monthIncome,
      monthExpense,
      monthBalance: monthIncome - monthExpense
    };
  }

  function switchView(view) {
    currentView = view;
    els.coopView.classList.toggle("hidden", view !== "coop");
    els.financeView.classList.toggle("hidden", view !== "finance");

    document.querySelectorAll(".folder-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });
    if (els.dockFinanceBtn) {
      els.dockFinanceBtn.classList.toggle("active-dock", view === "finance");
    }
  }

  function switchFinanceTab(tab) {
    currentFinanceTab = tab;
    els.financeDailyPanel.classList.toggle("hidden", tab !== "daily");
    els.financeMonthlyPanel.classList.toggle("hidden", tab !== "monthly");

    document.querySelectorAll(".subtab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.financeTab === tab);
    });
  }

  function render() {
    const totals = computeTotals();
    const todayFormatted = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(new Date());

    els.coopTitle.textContent = state.settings.coopName || "Kandang Ayam";
    els.todayLabel.textContent = todayFormatted;

    const isEmpty = state.records.length === 0;
    els.demoBadge.classList.toggle("hidden", !state.settings.isDemo);
    els.quickDemoBtn.classList.toggle("hidden", !isEmpty);

    // Feed card
    const feedDisplayKg = totals.feedKg;
    els.feedStockValue.textContent = `${formatNumber(feedDisplayKg)} kg`;
    const sakCount = feedDisplayKg / 50;
    els.feedStockSub.textContent = `${formatNumber(sakCount)} sak (isi 50 kg)`;

    const threshold = state.settings.lowFeedThreshold;
    const isLowFeed = feedDisplayKg <= threshold;
    if (state.records.some((r) => r.category === "feed") && isLowFeed) {
      els.feedBadge.textContent = "Menipis";
      els.feedBadge.classList.add("low");
      els.feedAlertBanner.classList.remove("hidden");
      els.feedAlertText.textContent = `Stok pakan tersisa ${formatNumber(feedDisplayKg)} kg (batas aman ${formatNumber(threshold)} kg).`;
    } else {
      els.feedBadge.textContent = "Aman";
      els.feedBadge.classList.remove("low");
      els.feedAlertBanner.classList.add("hidden");
    }

    // Chicken card
    els.chickenCountValue.textContent = `${formatNumber(totals.chickenCount)} ekor`;
    if (totals.chickenInTotal === 0 && totals.chickenOutTotal === 0) {
      els.chickenSub.textContent = "Belum ada catatan ayam";
    } else {
      els.chickenSub.textContent = `Masuk ${formatNumber(totals.chickenInTotal)} • Keluar ${formatNumber(totals.chickenOutTotal)}`;
    }

    // Egg card
    els.eggTodayValue.textContent = `${formatNumber(totals.eggTodayButir)} butir`;
    const eggParts = [];
    if (totals.eggTodayKg > 0) eggParts.push(`${formatNumber(totals.eggTodayKg)} kg`);
    if (totals.chickenCount > 0 && totals.eggTodayButir > 0) {
      const pct = Math.min(100, Math.round((totals.eggTodayButir / totals.chickenCount) * 100));
      eggParts.push(`Produktif ${pct}%`);
    }
    eggParts.push(`Bulan ini: ${formatNumber(totals.eggMonthButir)} butir`);
    els.eggSub.textContent = eggParts.join(" • ");

    // 4th Summary Card (Laporan Keuangan summary)
    els.balanceLabel.textContent = "Keuangan Bulan Ini";
    els.balanceValue.textContent = formatRupiah(totals.monthBalance);
    els.balanceValue.classList.toggle("positive", totals.monthBalance > 0);
    els.balanceValue.classList.toggle("negative", totals.monthBalance < 0);
    els.balanceSub.textContent = `Masuk ${formatRupiah(totals.monthIncome)} • Keluar ${formatRupiah(totals.monthExpense)}`;

    renderCoopList();
    renderFinanceDaily();
    renderFinanceMonthly();
  }

  function createRecordItemElement(r) {
    const li = document.createElement("li");
    li.className = "record-item";

    const left = document.createElement("div");
    left.className = "record-left";

    const icon = document.createElement("span");
    icon.className = `record-icon ${r.category}`;
    icon.textContent = CATEGORY_META[r.category]?.emoji || "📝";

    const info = document.createElement("div");
    info.className = "record-info";

    const title = document.createElement("div");
    title.className = "record-title";
    title.textContent = r.title || CATEGORY_META[r.category]?.title || "Catatan";

    const meta = document.createElement("div");
    meta.className = "record-meta";
    const metaParts = [formatDateID(r.date)];
    if (r.note) metaParts.push(r.note);
    meta.textContent = metaParts.join(" • ");

    info.appendChild(title);
    info.appendChild(meta);
    left.appendChild(icon);
    left.appendChild(info);

    const right = document.createElement("div");
    right.className = "record-right";

    const amt = document.createElement("div");
    amt.className = "record-amount";
    if (r.category === "egg") {
      amt.classList.add("neutral");
      amt.textContent = r.secondaryAmount
        ? `${formatNumber(r.amount)} btr (${formatNumber(r.secondaryAmount)} kg)`
        : `${formatNumber(r.amount)} butir`;
    } else if (r.category === "feed") {
      const isIn = r.mode === "in";
      amt.classList.add(isIn ? "positive" : "negative");
      amt.textContent = `${isIn ? "+" : "-"}${formatNumber(r.amount)} kg`;
    } else if (r.category === "chicken") {
      const isIn = r.mode === "in";
      amt.classList.add(isIn ? "positive" : "negative");
      amt.textContent = `${isIn ? "+" : "-"}${formatNumber(r.amount)} ekor`;
    } else if (r.category === "income") {
      amt.classList.add("positive");
      amt.textContent = `+${formatRupiah(r.amount)}`;
    } else if (r.category === "expense") {
      amt.classList.add("negative");
      amt.textContent = `-${formatRupiah(r.amount)}`;
    }

    const actions = document.createElement("div");
    actions.className = "record-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "mini-link";
    editBtn.textContent = "Ubah";
    editBtn.addEventListener("click", () => openEntryModal(r.category, r));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "mini-link delete";
    delBtn.textContent = "Hapus";
    delBtn.addEventListener("click", () => deleteRecord(r.id));

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    right.appendChild(amt);
    right.appendChild(actions);

    li.appendChild(left);
    li.appendChild(right);
    return li;
  }

  function renderCoopList() {
    const today = getTodayISO();
    const monthPrefix = getCurrentMonthPrefix();
    const coopCats = new Set(["egg", "feed", "chicken"]);

    const filtered = state.records
      .filter((r) => {
        if (!coopCats.has(r.category)) return false;
        if (currentFilter !== "all" && r.category !== currentFilter) return false;
        if (currentPeriod === "today") return r.date === today;
        if (currentPeriod === "month") return r.date && r.date.startsWith(monthPrefix);
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return (b.date || "").localeCompare(a.date || "");
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

    els.recordList.innerHTML = "";
    if (filtered.length === 0) {
      els.emptyState.classList.remove("hidden");
      return;
    }

    els.emptyState.classList.add("hidden");
    const fragment = document.createDocumentFragment();
    for (const r of filtered) {
      fragment.appendChild(createRecordItemElement(r));
    }
    els.recordList.appendChild(fragment);
  }

  function renderFinanceDaily() {
    els.dailyReportDate.value = selectedDailyDate;
    const today = getTodayISO();
    const yesterday = getTodayISO(-1);
    if (selectedDailyDate === today) els.dailyDateLabel.textContent = "Hari Ini";
    else if (selectedDailyDate === yesterday) els.dailyDateLabel.textContent = "Kemarin";
    else els.dailyDateLabel.textContent = formatDateID(selectedDailyDate);

    const dailyRecords = state.records
      .filter((r) => (r.category === "income" || r.category === "expense") && r.date === selectedDailyDate)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    let dayIn = 0;
    let dayOut = 0;
    for (const r of dailyRecords) {
      if (r.category === "income") dayIn += Number(r.amount) || 0;
      else dayOut += Number(r.amount) || 0;
    }
    const dayNet = dayIn - dayOut;

    els.dailyIncomeValue.textContent = formatRupiah(dayIn);
    els.dailyExpenseValue.textContent = formatRupiah(dayOut);
    els.dailyBalanceValue.textContent = formatRupiah(dayNet);
    els.dailyBalanceValue.classList.toggle("positive", dayNet > 0);
    els.dailyBalanceValue.classList.toggle("negative", dayNet < 0);
    els.dailyCountLabel.textContent = `${dailyRecords.length} transaksi`;

    els.dailyFinanceList.innerHTML = "";
    if (dailyRecords.length === 0) {
      els.dailyEmptyState.classList.remove("hidden");
      return;
    }

    els.dailyEmptyState.classList.add("hidden");
    const fragment = document.createDocumentFragment();
    for (const r of dailyRecords) {
      fragment.appendChild(createRecordItemElement(r));
    }
    els.dailyFinanceList.appendChild(fragment);
  }

  function renderFinanceMonthly() {
    els.monthlyReportMonth.value = selectedMonth;
    els.monthlyLabel.textContent = formatMonthID(selectedMonth);

    const financeRecords = state.records.filter(
      (r) => r.category === "income" || r.category === "expense"
    );

    const monthRecords = financeRecords.filter(
      (r) => r.date && r.date.startsWith(selectedMonth)
    );

    let monthIn = 0;
    let monthOut = 0;
    const byDay = new Map();

    for (const r of monthRecords) {
      const amt = Number(r.amount) || 0;
      const isIn = r.category === "income";
      if (isIn) monthIn += amt;
      else monthOut += amt;

      const dayKey = r.date || "";
      if (!byDay.has(dayKey)) {
        byDay.set(dayKey, { income: 0, expense: 0, count: 0 });
      }
      const bucket = byDay.get(dayKey);
      if (isIn) bucket.income += amt;
      else bucket.expense += amt;
      bucket.count += 1;
    }

    const monthNet = monthIn - monthOut;
    els.monthlyIncomeValue.textContent = formatRupiah(monthIn);
    els.monthlyExpenseValue.textContent = formatRupiah(monthOut);
    els.monthlyBalanceValue.textContent = formatRupiah(monthNet);
    els.monthlyBalanceValue.classList.toggle("positive", monthNet > 0);
    els.monthlyBalanceValue.classList.toggle("negative", monthNet < 0);

    const totalFlow = monthIn + monthOut;
    if (totalFlow > 0) {
      const pct = Math.round((monthIn / totalFlow) * 100);
      els.financeBarIncome.style.width = `${pct}%`;
      els.financeNote.textContent = monthNet >= 0
        ? `Untung bersih ${formatRupiah(monthNet)} di bulan ${formatMonthID(selectedMonth)}.`
        : `Pengeluaran lebih besar ${formatRupiah(Math.abs(monthNet))} di bulan ${formatMonthID(selectedMonth)}.`;
    } else {
      els.financeBarIncome.style.width = "50%";
      els.financeNote.textContent = "Belum ada transaksi keuangan di bulan ini.";
    }

    // Daily recap inside selected month
    els.monthlyDailyRecapList.innerHTML = "";
    const dayEntries = Array.from(byDay.entries()).sort((a, b) => b[0].localeCompare(a[0]));

    if (dayEntries.length === 0) {
      els.monthlyEmptyState.classList.remove("hidden");
    } else {
      els.monthlyEmptyState.classList.add("hidden");
      const frag = document.createDocumentFragment();
      for (const [dayIso, stats] of dayEntries) {
        const net = stats.income - stats.expense;
        const li = document.createElement("li");
        li.className = "recap-row clickable";
        li.title = "Ketuk untuk melihat laporan harian tanggal ini";
        li.addEventListener("click", () => {
          selectedDailyDate = dayIso;
          switchFinanceTab("daily");
          renderFinanceDaily();
        });

        const left = document.createElement("div");
        const dateEl = document.createElement("div");
        dateEl.className = "recap-date";
        dateEl.textContent = formatDateID(dayIso);
        const metaEl = document.createElement("div");
        metaEl.className = "recap-meta";
        metaEl.textContent = `${stats.count} transaksi • Lihat rincian →`;
        left.appendChild(dateEl);
        left.appendChild(metaEl);

        const nums = document.createElement("div");
        nums.className = "recap-numbers";
        const inSpan = document.createElement("span");
        inSpan.className = "recap-in";
        inSpan.textContent = `Masuk: ${formatRupiah(stats.income)}`;
        const outSpan = document.createElement("span");
        outSpan.className = "recap-out";
        outSpan.textContent = `Keluar: ${formatRupiah(stats.expense)}`;
        const netSpan = document.createElement("span");
        netSpan.className = `recap-net ${net >= 0 ? "positive" : "negative"}`;
        netSpan.textContent = `Bersih: ${formatRupiah(net)}`;

        nums.appendChild(inSpan);
        nums.appendChild(outSpan);
        nums.appendChild(netSpan);

        li.appendChild(left);
        li.appendChild(nums);
        frag.appendChild(li);
      }
      els.monthlyDailyRecapList.appendChild(frag);
    }

    // All months overview
    const byMonth = new Map();
    for (const r of financeRecords) {
      if (!r.date || r.date.length < 7) continue;
      const ym = r.date.slice(0, 7);
      if (!byMonth.has(ym)) byMonth.set(ym, { income: 0, expense: 0, count: 0 });
      const b = byMonth.get(ym);
      const amt = Number(r.amount) || 0;
      if (r.category === "income") b.income += amt;
      else b.expense += amt;
      b.count += 1;
    }

    const monthEntries = Array.from(byMonth.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    els.allMonthsRecapList.innerHTML = "";
    if (monthEntries.length === 0) {
      els.allMonthsSection.classList.add("hidden");
    } else {
      els.allMonthsSection.classList.remove("hidden");
      const mFrag = document.createDocumentFragment();
      for (const [ym, stats] of monthEntries) {
        const net = stats.income - stats.expense;
        const li = document.createElement("li");
        li.className = "recap-row clickable";
        li.addEventListener("click", () => {
          selectedMonth = ym;
          renderFinanceMonthly();
        });

        const left = document.createElement("div");
        const mDate = document.createElement("div");
        mDate.className = "recap-date";
        mDate.textContent = formatMonthID(ym);
        const mMeta = document.createElement("div");
        mMeta.className = "recap-meta";
        mMeta.textContent = `${stats.count} transaksi`;
        left.appendChild(mDate);
        left.appendChild(mMeta);

        const nums = document.createElement("div");
        nums.className = "recap-numbers";
        const inSpan = document.createElement("span");
        inSpan.className = "recap-in";
        inSpan.textContent = `Masuk: ${formatRupiah(stats.income)}`;
        const outSpan = document.createElement("span");
        outSpan.className = "recap-out";
        outSpan.textContent = `Keluar: ${formatRupiah(stats.expense)}`;
        const netSpan = document.createElement("span");
        netSpan.className = `recap-net ${net >= 0 ? "positive" : "negative"}`;
        netSpan.textContent = `Bersih: ${formatRupiah(net)}`;

        nums.appendChild(inSpan);
        nums.appendChild(outSpan);
        nums.appendChild(netSpan);

        li.appendChild(left);
        li.appendChild(nums);
        mFrag.appendChild(li);
      }
      els.allMonthsRecapList.appendChild(mFrag);
    }
  }

  // Modal helpers
  function openEntryModal(category, existingRecord = null) {
    const meta = CATEGORY_META[category];
    if (!meta) return;

    els.formError.classList.add("hidden");
    els.entryId.value = existingRecord ? existingRecord.id : "";
    els.entryCategory.value = category;
    els.entryTitle.value = existingRecord?.title || "";
    els.modalTitle.textContent = existingRecord ? `Ubah ${meta.title.replace("Catat ", "")}` : meta.title;

    els.modeGroup.classList.add("hidden");
    els.presetGroup.classList.add("hidden");
    els.titleGroup.classList.add("hidden");
    els.amountPrefix.classList.add("hidden");
    els.amountSuffix.classList.add("hidden");
    els.sakHelperRow.classList.add("hidden");
    els.secondaryAmountGroup.classList.add("hidden");
    els.formRow.classList.remove("two-cols");

    if (meta.modes) {
      els.modeGroup.classList.remove("hidden");
      const defaultMode = existingRecord?.mode || meta.modes[0].value;
      els.entryMode.value = defaultMode;
      renderModeButtons(meta.modes, defaultMode, category);
    } else {
      els.entryMode.value = "";
    }

    renderPresetsForCategory(category, existingRecord?.title || "");

    if (category === "income" || category === "expense") {
      els.titleGroup.classList.remove("hidden");
      els.titleLabel.textContent = category === "income" ? "Sumber Pemasukan" : "Keperluan Pengeluaran";
      els.entryTitle.placeholder = category === "income" ? "Contoh: Jual telur" : "Contoh: Beli pakan";
    } else {
      els.titleGroup.classList.add("hidden");
    }

    els.amountLabel.textContent = meta.amountLabel;
    if (meta.prefix) {
      els.amountPrefix.textContent = meta.prefix;
      els.amountPrefix.classList.remove("hidden");
    }
    if (meta.suffix) {
      els.amountSuffix.textContent = meta.suffix;
      els.amountSuffix.classList.remove("hidden");
    }
    els.entryAmount.value = existingRecord ? existingRecord.amount : "";
    updateAmountPreview();

    if (meta.hasSakHelper) {
      els.sakHelperRow.classList.remove("hidden");
    }

    if (meta.hasSecondary) {
      els.secondaryAmountGroup.classList.remove("hidden");
      els.secondaryAmountLabel.textContent = meta.secondaryLabel;
      els.secondarySuffix.textContent = meta.secondarySuffix;
      els.entrySecondaryAmount.value = existingRecord?.secondaryAmount || "";
      els.formRow.classList.add("two-cols");
    } else {
      els.entrySecondaryAmount.value = "";
    }

    // Default date: if in finance daily view and adding new income/expense, use selectedDailyDate
    const defaultDate =
      (category === "income" || category === "expense") && currentView === "finance" && currentFinanceTab === "daily"
        ? selectedDailyDate
        : getTodayISO();
    els.entryDate.value = existingRecord?.date || defaultDate;
    els.entryNote.value = existingRecord?.note || "";

    els.entryModal.classList.remove("hidden");
    setTimeout(() => els.entryAmount.focus(), 50);
  }

  function updateAmountPreview() {
    const category = els.entryCategory.value;
    const val = Number(els.entryAmount.value);
    if ((category === "income" || category === "expense") && Number.isFinite(val) && val > 0) {
      els.amountPreview.textContent = `Terbaca: ${formatRupiah(val)}`;
      els.amountPreview.classList.remove("hidden");
    } else {
      els.amountPreview.classList.add("hidden");
    }
  }

  function renderModeButtons(modes, activeMode, category) {
    els.modeButtons.innerHTML = "";
    for (const m of modes) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      if (m.value === activeMode) {
        btn.classList.add(m.isDanger ? "active-danger" : "active");
      }
      btn.textContent = m.label;
      btn.addEventListener("click", () => {
        els.entryMode.value = m.value;
        renderModeButtons(modes, m.value, category);
        if (category === "chicken") {
          els.entryTitle.value = "";
        }
        renderPresetsForCategory(category, els.entryTitle.value);
      });
      els.modeButtons.appendChild(btn);
    }
  }

  function renderPresetsForCategory(category, currentTitle) {
    const meta = CATEGORY_META[category];
    let presets = meta.presets || [];
    if (category === "chicken") {
      presets = els.entryMode.value === "in" ? meta.presetsIn : meta.presetsOut;
    }

    if (!presets.length) {
      els.presetGroup.classList.add("hidden");
      return;
    }

    els.presetGroup.classList.remove("hidden");
    els.presetLabel.textContent = "Pilih Cepat";
    els.presetChips.innerHTML = "";

    const selectedTitle = currentTitle || presets[0];
    if (category !== "income" && category !== "expense" && !els.entryTitle.value) {
      els.entryTitle.value = selectedTitle;
    }

    for (const label of presets) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "mini-chip";
      if (els.entryTitle.value === label) {
        chip.classList.add("active");
      }
      chip.textContent = label;
      chip.addEventListener("click", () => {
        els.entryTitle.value = label;
        for (const el of els.presetChips.children) {
          el.classList.toggle("active", el.textContent === label);
        }
      });
      els.presetChips.appendChild(chip);
    }
  }

  function closeEntryModal() {
    els.entryModal.classList.add("hidden");
  }

  function handleSaveEntry(e) {
    e.preventDefault();
    const category = els.entryCategory.value;
    const mode = els.entryMode.value;
    const amount = Number(els.entryAmount.value);
    const secondaryAmount = Number(els.entrySecondaryAmount.value) || 0;
    const date = els.entryDate.value || getTodayISO();
    const note = els.entryNote.value.trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      els.formError.textContent = "Masukkan jumlah atau nominal lebih dari 0.";
      els.formError.classList.remove("hidden");
      els.entryAmount.focus();
      return;
    }

    let title = els.entryTitle.value.trim();
    if (!title) {
      if (category === "egg") title = "Panen Telur";
      else if (category === "feed") title = mode === "in" ? "Tambah Stok Pakan" : "Pakai Pakan";
      else if (category === "chicken") title = mode === "in" ? "Ayam Masuk" : "Ayam Keluar";
      else if (category === "income") title = "Pemasukan Kandang";
      else if (category === "expense") title = "Pengeluaran Kandang";
    }

    const existingId = els.entryId.value;
    if (existingId) {
      const idx = state.records.findIndex((r) => r.id === existingId);
      if (idx !== -1) {
        state.records[idx] = {
          ...state.records[idx],
          category,
          mode,
          title,
          amount,
          secondaryAmount,
          date,
          note
        };
      }
      showToast("Catatan diperbarui & disimpan");
    } else {
      state.records.push({
        id: generateId(),
        category,
        mode,
        title,
        amount,
        secondaryAmount,
        date,
        note,
        createdAt: Date.now()
      });
      showToast("Catatan tersimpan");
    }

    if (category === "income" || category === "expense") {
      selectedDailyDate = date;
      selectedMonth = date.slice(0, 7);
    }

    saveState();
    render();
    closeEntryModal();
  }

  function deleteRecord(id) {
    const target = state.records.find((r) => r.id === id);
    if (!target) return;
    if (!window.confirm(`Hapus catatan "${target.title}"?`)) return;

    state.records = state.records.filter((r) => r.id !== id);
    saveState();
    render();
    showToast("Catatan dihapus");
  }

  // Save & Export Modal
  function openSaveModal() {
    updateSaveStatusUI();
    els.saveModal.classList.remove("hidden");
  }

  function closeSaveModal() {
    els.saveModal.classList.add("hidden");
  }

  function handleSaveNow() {
    saveState();
    showToast("Data kandang & laporan berhasil disimpan");
  }

  // Settings Modal
  function openSettingsModal() {
    els.settingCoopName.value = state.settings.coopName || "Kandang Ayam";
    els.settingLowFeed.value = state.settings.lowFeedThreshold ?? 50;
    els.settingsModal.classList.remove("hidden");
  }

  function closeSettingsModal() {
    els.settingsModal.classList.add("hidden");
  }

  function handleSaveSettings(e) {
    e.preventDefault();
    state.settings.coopName = els.settingCoopName.value.trim() || "Kandang Ayam";
    const threshold = Number(els.settingLowFeed.value);
    state.settings.lowFeedThreshold = Number.isFinite(threshold) && threshold >= 0 ? threshold : 50;
    saveState();
    render();
    closeSettingsModal();
    showToast("Pengaturan disimpan");
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function downloadFile(filename, content, mimeType) {
    downloadBlob(filename, new Blob([content], { type: mimeType }));
  }

  function handleExportJson() {
    const filename = `data-kandang-${getTodayISO()}.json`;
    downloadFile(filename, JSON.stringify(state, null, 2), "application/json");
    showToast("File data kandang diunduh");
  }

  function handleImportJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));
        if (!Array.isArray(imported.records)) {
          throw new Error("Format tidak valid");
        }
        state = {
          settings: {
            coopName: imported?.settings?.coopName || "Kandang Ayam",
            lowFeedThreshold: Number(imported?.settings?.lowFeedThreshold) || 50,
            isDemo: false,
            lastSavedAt: new Date().toISOString()
          },
          records: imported.records
        };
        saveState();
        render();
        closeSaveModal();
        closeSettingsModal();
        showToast("Data kandang berhasil dibuka");
      } catch {
        window.alert("File simpanan tidak valid atau rusak.");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  function handleExportExcel() {
    const financeRecords = state.records.filter(
      (r) => r.category === "income" || r.category === "expense"
    );

    if (financeRecords.length === 0) {
      showToast("Belum ada data pemasukan atau pengeluaran");
      return;
    }

    if (!window.KandangExcel || typeof window.KandangExcel.createFinanceWorkbookBlob !== "function") {
      showToast("Fitur ekspor Excel gagal dimuat");
      return;
    }

    const totals = computeTotals();
    let allIncome = 0;
    let allExpense = 0;
    for (const r of financeRecords) {
      if (r.category === "income") allIncome += Number(r.amount) || 0;
      else allExpense += Number(r.amount) || 0;
    }

    const blob = window.KandangExcel.createFinanceWorkbookBlob(
      state.settings.coopName || "Kandang Ayam",
      financeRecords,
      {
        feedKg: totals.feedKg,
        chickenCount: totals.chickenCount,
        eggTodayButir: totals.eggTodayButir,
        eggMonthButir: totals.eggMonthButir,
        allIncome,
        allExpense
      }
    );

    const filename = `laporan-keuangan-kandang-${getTodayISO()}.xlsx`;
    downloadBlob(filename, blob);
    showToast("Laporan Excel (.xlsx) diunduh");
  }

  function loadSampleData(skipConfirm = false) {
    if (!skipConfirm && state.records.length > 0 && !window.confirm("Tambahkan contoh data ke catatan saat ini?")) {
      return;
    }
    state.records.push(...createSampleRecords());
    state.settings.isDemo = true;
    saveState();
    render();
    closeSettingsModal();
    showToast("Contoh data demo dimuat");
  }

  function clearAllData() {
    if (!window.confirm("Yakin ingin menghapus SEMUA catatan? Tindakan ini tidak bisa dibatalkan.")) {
      return;
    }
    state = structuredCloneCompat(defaultState);
    saveState();
    render();
    closeSettingsModal();
    showToast("Semua data dihapus");
  }

  // Event bindings
  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => openEntryModal(btn.dataset.openModal));
  });

  document.querySelectorAll(".folder-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  document.getElementById("goToFinanceBtn").addEventListener("click", () => {
    switchView("finance");
  });

  const finCard = document.getElementById("financeSummaryCard");
  finCard.addEventListener("click", () => switchView("finance"));
  finCard.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      switchView("finance");
    }
  });

  els.dockFinanceBtn.addEventListener("click", () => {
    switchView(currentView === "finance" ? "coop" : "finance");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("dockSaveBtn").addEventListener("click", openSaveModal);

  document.querySelectorAll(".subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchFinanceTab(btn.dataset.financeTab));
  });

  els.dailyReportDate.addEventListener("change", () => {
    selectedDailyDate = els.dailyReportDate.value || getTodayISO();
    renderFinanceDaily();
  });

  document.getElementById("dailyTodayBtn").addEventListener("click", () => {
    selectedDailyDate = getTodayISO();
    renderFinanceDaily();
  });

  document.getElementById("dailyYesterdayBtn").addEventListener("click", () => {
    selectedDailyDate = getTodayISO(-1);
    renderFinanceDaily();
  });

  els.monthlyReportMonth.addEventListener("change", () => {
    selectedMonth = els.monthlyReportMonth.value || getCurrentMonthPrefix();
    renderFinanceMonthly();
  });

  document.querySelectorAll("[data-add-kg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const addVal = Number(btn.dataset.addKg) || 0;
      const curVal = Number(els.entryAmount.value) || 0;
      els.entryAmount.value = curVal + addVal;
    });
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFilter = btn.dataset.filter;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderCoopList();
    });
  });

  document.querySelectorAll(".period-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentPeriod = btn.dataset.period;
      document.querySelectorAll(".period-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderCoopList();
    });
  });

  els.entryForm.addEventListener("submit", handleSaveEntry);
  els.entryAmount.addEventListener("input", updateAmountPreview);
  els.entryTitle.addEventListener("input", () => {
    const val = els.entryTitle.value.trim();
    for (const el of els.presetChips.children) {
      el.classList.toggle("active", el.textContent === val);
    }
  });
  document.getElementById("closeEntryModal").addEventListener("click", closeEntryModal);
  document.getElementById("cancelEntryBtn").addEventListener("click", closeEntryModal);
  els.entryModal.addEventListener("click", (e) => {
    if (e.target === els.entryModal) closeEntryModal();
  });

  document.getElementById("openSaveBtn").addEventListener("click", openSaveModal);
  document.getElementById("financeSaveBtn").addEventListener("click", openSaveModal);
  document.getElementById("closeSaveModal").addEventListener("click", closeSaveModal);
  document.getElementById("saveNowBtn").addEventListener("click", handleSaveNow);
  els.saveModal.addEventListener("click", (e) => {
    if (e.target === els.saveModal) closeSaveModal();
  });

  document.getElementById("openSettingsBtn").addEventListener("click", openSettingsModal);
  document.getElementById("closeSettingsModal").addEventListener("click", closeSettingsModal);
  els.settingsModal.addEventListener("click", (e) => {
    if (e.target === els.settingsModal) closeSettingsModal();
  });

  els.settingsForm.addEventListener("submit", handleSaveSettings);
  document.getElementById("exportJsonBtn").addEventListener("click", handleExportJson);
  els.importJsonInput.addEventListener("change", handleImportJson);
  document.getElementById("exportExcelQuickBtn").addEventListener("click", handleExportExcel);
  document.getElementById("exportExcelModalBtn").addEventListener("click", handleExportExcel);
  document.getElementById("loadSampleBtn").addEventListener("click", () => loadSampleData(false));
  document.getElementById("emptyDemoBtn").addEventListener("click", () => loadSampleData(true));
  els.quickDemoBtn.addEventListener("click", () => loadSampleData(true));
  document.getElementById("clearAllBtn").addEventListener("click", clearAllData);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeEntryModal();
      closeSaveModal();
      closeSettingsModal();
    }
  });

  // Auto-load demo data if ?demo=1 is passed and storage is still empty
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1" && state.records.length === 0) {
      state.records.push(...createSampleRecords());
      state.settings.isDemo = true;
      saveState();
    }
    if (params.get("tab") === "keuangan") {
      switchView("finance");
    }
  } catch {
    // Ignore URLSearchParams errors on restricted environments
  }

  // Initial render
  render();
})();
