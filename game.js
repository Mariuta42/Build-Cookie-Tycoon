(() => {
  'use strict';

  const STARTING_CASH = 100;
  const DAYS = 30;
  const VARIETIES = [
    { id: 'classic', name: 'Chocolate chip', shortName: 'Choc chip', emoji: '🍪', cost: 0.35, price: 1.5 },
    { id: 'oatmeal', name: 'Oat & raisin', shortName: 'Oat & raisin', emoji: '🌾', cost: 0.28, price: 1.25 },
    { id: 'double', name: 'Double chocolate', shortName: 'Double choc', emoji: '🍫', cost: 0.48, price: 1.85 },
    { id: 'sugar', name: 'Sugar sprinkle', shortName: 'Sugar sprinkle', emoji: '🌸', cost: 0.25, price: 1.1 }
  ];
  const AD_OPTIONS = [0, 5, 15, 30];
  const WEATHER = [
    { name: 'Sunny-side up', icon: '☀️', demand: 1.12, note: 'The sun is out and the high street is lively. Perfect cookie weather!', tip: 'Sunny days bring a few more window shoppers. Have a tempting batch ready!' },
    { name: 'A little drizzle', icon: '🌦️', demand: 0.88, note: 'A few clouds are about, but a warm cookie might be just what folks need.', tip: 'Quieter days reward a careful baker. Try a smaller batch and see how it goes.' },
    { name: 'Market day!', icon: '🧺', demand: 1.3, note: 'The town market is on! The high street is buzzing with hungry visitors.', tip: 'Market day draws a crowd. A bigger batch and a little advertising could pay off.' },
    { name: 'Cosy afternoon', icon: '☕', demand: 0.98, note: 'A calm, cosy day in the neighbourhood. Regulars may pop by for their favourite.', tip: 'Your regulars remember a fair price and a lovely cookie. Keep the quality up.' },
    { name: 'Festival in town!', icon: '🎈', demand: 1.48, note: 'There is a festival in the square! The whole town is out celebrating.', tip: 'A town festival is a lovely chance to sell out. Make sure you bake enough!' },
    { name: 'Quiet morning', icon: '🌤️', demand: 0.76, note: 'It is a slow start to the day. A friendly flyer might tempt a few people in.', tip: 'Save your pennies on slower days, or invest in a small campaign to bring folks by.' },
    { name: 'Sweet Saturday', icon: '✨', demand: 1.23, note: 'It is Saturday! The neighbourhood is out for a stroll and a treat.', tip: 'Weekend wanderers love a special. A touch of advertising can send footfall soaring.' }
  ];

  const $ = (id) => document.getElementById(id);
  const els = {
    day: $('day-number'), progress: $('progress-fill'), cash: $('cash-value'), profit: $('profit-value'),
    sold: $('sold-value'), reputation: $('rep-value'), repNote: $('rep-note'), bake: $('bake-amount'),
    bakeOutput: $('bake-output'), bakeCost: $('bake-cost'), price: $('cookie-price'), priceRange: $('price-range'),
    varietyButtons: [...document.querySelectorAll('.variety-option')],
    ingredientHint: $('ingredient-hint'), priceHint: $('price-hint'),
    adBudget: $('ad-budget'), spend: $('spend-preview'), cashAfter: $('cash-after-preview'),
    button: $('bake-button'), buttonLabel: $('bake-button-label'), error: $('form-error'),
    weatherIcon: $('weather-pill').querySelector('[aria-hidden="true"]'), weatherLabel: $('weather-label'),
    forecast: $('forecast-text'), tip: $('tip-text'), demandLabel: $('demand-label'), meter: $('demand-meter'),
    results: $('results-panel'), resultEyebrow: $('results-eyebrow'), resultHeading: $('results-heading'),
    resultBadge: $('result-badge'), resultMessage: $('result-message'), resultSold: $('result-sold'),
    resultRevenue: $('result-revenue'), resultExpenses: $('result-expenses'), resultProfit: $('result-profit'),
    resultCash: $('result-cash'), history: $('history-list'), historyCount: $('history-count'),
    customerScene: $('customer-scene'), customerCaption: $('customer-caption'),
    customerLane: $('customer-lane'), customerFootnote: $('customer-footnote'),
    form: $('plan-form'), adButtons: [...document.querySelectorAll('.ad-option')],
    reset: $('reset-button'), dialog: $('help-dialog'), toast: $('toast')
  };

  let state = loadState();
  let toastTimer;
  let latestDay = null;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem('marias-cookie-shop-v1'));
      if (saved && Array.isArray(saved.history) && Number.isFinite(saved.cash) && saved.day >= 1 && saved.day <= DAYS + 1) return saved;
    } catch (_) { /* Start a fresh shop if stored data is unreadable. */ }
    return { day: 1, cash: STARTING_CASH, totalProfit: 0, totalSold: 0, reputation: 0, history: [], lastPlan: null };
  }

  function saveState() {
    try { localStorage.setItem('marias-cookie-shop-v1', JSON.stringify(state)); } catch (_) { /* The game remains playable without browser storage. */ }
  }

  function money(amount) { return `£${Math.abs(amount).toFixed(2)}`; }
  function signedMoney(amount) { return amount < 0 ? `−${money(amount)}` : money(amount); }
  function reputationName() {
    if (state.reputation >= 75) return 'Local legend';
    if (state.reputation >= 50) return 'Town favourite';
    if (state.reputation >= 25) return 'Neighbourhood hit';
    if (state.reputation >= 10) return 'Getting noticed';
    return 'New on the block';
  }

  function currentWeather(day = state.day) {
    if (day > DAYS) return WEATHER[3];
    return WEATHER[((day - 1) * 3 + Math.floor((day - 1) / 4) * 2) % WEATHER.length];
  }

  function selectedVariety() {
    const id = els.varietyButtons.find((button) => button.classList.contains('selected'))?.dataset.variety || 'classic';
    return VARIETIES.find((variety) => variety.id === id) || VARIETIES[0];
  }

  function customerDemand(day, variety, price, adSpend) {
    const weather = currentWeather(day);
    const reputationLift = Math.min(state.reputation, 90) * 0.004;
    const priceFactor = Math.max(0.28, 1.08 - Math.max(0, price - variety.price) * 0.34 - Math.max(0, variety.price - price) * 0.08);
    const advertLift = adSpend === 0 ? 0 : adSpend === 5 ? 0.14 : adSpend === 15 ? 0.42 : 0.83;
    const base = (47 + day * 0.7) * weather.demand * (1 + reputationLift + advertLift) * priceFactor;
    const daySwing = [0.92, 1.08, 0.97, 1.13, 0.88, 1.04, 1.0][(day * 5 + 2) % 7];
    return Math.max(0, Math.round(base * daySwing));
  }

  function setRangeFill(input, min, max, value) {
    input.style.setProperty('--range-fill', `${((value - min) / (max - min)) * 100}%`);
  }

  function planValues() {
    const variety = selectedVariety();
    const maxBake = Math.floor(Math.max(0, state.cash - Number(els.adBudget.value)) / variety.cost);
    const bake = Math.min(Math.max(0, Math.round(Number(els.bake.value) || 0)), maxBake);
    const price = Math.round(Math.max(0.5, Math.min(5, Number(els.price.value) || 0.5)) * 100) / 100;
    const ads = Number(els.adBudget.value);
    return { bake, price, ads, variety, spend: bake * variety.cost + ads };
  }

  function updatePlan() {
    if (state.day > DAYS) return;
    const variety = selectedVariety();
    const maxBake = Math.floor(Math.max(0, state.cash - Number(els.adBudget.value)) / variety.cost);
    els.bake.max = String(maxBake);
    if (Number(els.bake.value) > maxBake) els.bake.value = String(maxBake);
    const { bake, price, ads, spend } = planValues();
    const cashAfter = state.cash - spend;
    els.bakeOutput.innerHTML = `${bake.toLocaleString('en-GB')} <span>cookies</span>`;
    els.bakeCost.textContent = `${money(bake * variety.cost)} ingredients`;
    els.ingredientHint.textContent = `${money(variety.cost)} ingredient cost each`;
    els.priceHint.textContent = `Suggested price ${money(variety.price)} each`;
    els.price.value = price.toFixed(2);
    els.priceRange.value = String(price);
    setRangeFill(els.bake, 0, Math.max(1, Number(els.bake.max)), bake);
    setRangeFill(els.priceRange, 0.5, 5, price);
    els.spend.textContent = money(spend);
    els.cashAfter.textContent = `${money(Math.max(0, cashAfter))} left in the till`;
    els.error.textContent = '';
    els.button.disabled = false;
    els.buttonLabel.textContent = 'Bake today’s batch';
    const forecast = customerDemand(state.day, variety, price, ads);
    els.demandLabel.textContent = forecast < 35 ? 'A quiet little day' : forecast < 65 ? 'A steady stream' : forecast < 95 ? 'Busy on the high street' : 'A proper cookie rush';
    els.meter.style.width = `${Math.min(100, Math.max(8, forecast / 1.2))}%`;
  }

  function renderHistory() {
    const count = state.history.length;
    els.historyCount.textContent = `${count} ${count === 1 ? 'day' : 'days'}`;
    if (!count) {
      els.history.innerHTML = '<div class="empty-history"><span>🥄</span><p>Your first day is waiting to be whisked up.</p></div>';
      return;
    }
    els.history.innerHTML = [...state.history].reverse().map((day) => `
      <div class="history-row"><div><div class="history-day">Day ${day.day} · ${day.sold} ${day.varietyShortName || 'cookies'} sold</div><div class="history-info">${money(day.revenue)} in sales</div></div>
      <span class="history-profit ${day.profit < 0 ? 'negative' : ''}">${signedMoney(day.profit)}</span></div>`).join('');
  }

  function showCustomerScene(day) {
    const customerCount = Math.ceil(day.sold / 4);
    const animatedCount = Math.min(customerCount, 18);
    const faces = ['🧑🏻', '👩🏽', '🧔🏼', '👵🏻', '👨🏿', '👩🏻‍🦱', '🧑🏽‍🦰', '👨🏻', '👩🏾', '👨🏽‍🦱', '👩🏻', '🧑🏼', '👨🏻‍🦰', '👩🏼‍🦰', '👩🏽‍🦱', '👵🏽', '👨🏼', '🧑🏾'];
    els.customerLane.replaceChildren();
    els.customerScene.classList.toggle('quiet', customerCount === 0);
    if (customerCount === 0) {
      els.customerCaption.textContent = 'A quiet little day at the shop';
      els.customerFootnote.textContent = 'The oven will be warm and ready for tomorrow.';
      return;
    }
    els.customerCaption.textContent = `${customerCount} ${customerCount === 1 ? 'customer' : 'customers'} popped in for a treat!`;
    els.customerFootnote.textContent = customerCount > animatedCount
      ? `${day.sold} cookies sold · A cheerful crowd of ${animatedCount} shoppers represents everyone who stopped by.`
      : `About four cookies per customer · ${day.sold} ${day.sold === 1 ? 'cookie' : 'cookies'} sold.`;
    for (let i = 0; i < animatedCount; i += 1) {
      const visitor = document.createElement('span');
      visitor.className = 'customer-visit';
      visitor.style.setProperty('--visit-delay', `${i * 115}ms`);
      const person = document.createElement('span');
      person.className = 'customer-person';
      person.textContent = faces[(day.day * 3 + i) % faces.length];
      const cookie = document.createElement('span');
      cookie.className = 'purchase-bubble';
      cookie.textContent = '🍪';
      visitor.append(person, cookie);
      els.customerLane.append(visitor);
    }
  }

  function render() {
    const finished = state.day > DAYS;
    const shownDay = Math.min(state.day, DAYS);
    els.day.textContent = String(shownDay).padStart(2, '0');
    els.progress.style.width = `${(state.history.length / DAYS) * 100}%`;
    els.cash.textContent = money(state.cash);
    els.profit.textContent = signedMoney(state.totalProfit);
    els.profit.style.color = state.totalProfit < 0 ? '#bd655d' : '';
    els.sold.textContent = state.totalSold.toLocaleString('en-GB');
    els.reputation.textContent = reputationName();
    els.repNote.textContent = state.reputation >= 75 ? 'The whole town loves your cookies' : state.reputation >= 25 ? 'Your regulars are spreading the word' : 'Every great bakery starts somewhere';
    renderHistory();
    if (finished) {
      els.form.hidden = true;
      els.results.hidden = true;
      $('decision-heading').textContent = '30 delicious days.';
      $('welcome-eyebrow').textContent = 'WHAT A SWEET LITTLE RUN';
      els.weatherLabel.textContent = 'Shop closed';
      els.weatherIcon.textContent = '🎉';
      els.forecast.textContent = state.cash >= STARTING_CASH ? 'Thirty days of hard work, warm cookies, and a shop all your own. What a lovely little business you built!' : 'Thirty days in business is something to be proud of. Every great baker learns a little more each day!';
      els.tip.textContent = state.cash >= STARTING_CASH ? 'Your shop finished in the black. The town has a new favourite bakery!' : 'Thank you for baking with us. There is always another recipe to try!';
      els.demandLabel.textContent = 'All done!';
      els.meter.style.width = '100%';
      $('weather-pill').lastElementChild.textContent = 'Grand finale';
      if (els.results.dataset.finalShown !== 'true') showFinal();
      return;
    }
    els.form.hidden = false;
    $('decision-heading').textContent = 'Make today’s plan';
    $('welcome-eyebrow').textContent = 'YOUR VERY OWN LITTLE BAKERY';
    const weather = currentWeather();
    els.weatherIcon.textContent = weather.icon;
    els.weatherLabel.textContent = weather.name;
    els.forecast.textContent = weather.note;
    els.tip.textContent = weather.tip;
    els.adButtons.forEach((button) => button.classList.toggle('selected', Number(button.dataset.ad) === Number(els.adBudget.value)));
    updatePlan();
  }

  function showRecap(day) {
    latestDay = day;
    showCustomerScene(day);
    els.results.hidden = false;
    els.results.dataset.finalShown = 'false';
    els.resultEyebrow.textContent = `DAY ${day.day} RECAP`;
    els.resultHeading.textContent = day.profit >= 25 ? 'What a lovely day!' : day.profit > 0 ? 'A sweet little success.' : day.profit === 0 ? 'A quiet day at the shop.' : 'Tomorrow is a fresh start.';
    els.resultBadge.textContent = day.profit >= 25 ? 'Baking up a storm' : day.profit > 0 ? 'In the black' : day.profit === 0 ? 'Break even' : 'Finding your feet';
    const varietyNote = `Your ${day.varietyEmoji || '🍪'} ${day.varietyName || 'cookie'} batch brought in ${day.sold} sales. `;
    els.resultMessage.textContent = varietyNote + (day.sold < day.baked ? `${day.baked - day.sold} cookies stayed on the tray. Try matching tomorrow’s batch to the neighbourhood’s appetite.` : day.sold === 0 ? 'It was a quiet one, but there’s always another day (and another tray) tomorrow.' : 'You sold every last cookie. Word of your lovely little shop is getting around!');
    els.resultSold.textContent = `${day.sold} of ${day.baked}`;
    els.resultRevenue.textContent = money(day.revenue);
    els.resultExpenses.textContent = money(day.expenses);
    els.resultProfit.textContent = signedMoney(day.profit);
    els.resultProfit.style.color = day.profit < 0 ? '#bd655d' : '';
    els.resultCash.textContent = money(day.cashAfter);
  }

  function showFinal() {
    const lastDay = state.history[state.history.length - 1];
    if (lastDay) showCustomerScene(lastDay);
    els.results.hidden = false;
    els.results.dataset.finalShown = 'true';
    els.resultEyebrow.textContent = 'YOUR 30-DAY STORY';
    els.resultHeading.textContent = state.cash >= STARTING_CASH ? 'You built a little gem.' : 'Every baker has a first batch.';
    els.resultBadge.textContent = state.cash >= 500 ? 'Local legend' : state.cash >= STARTING_CASH ? 'Sweet success' : 'Keep on baking';
    els.resultMessage.textContent = `After 30 days, your shop has ${state.cash >= STARTING_CASH ? 'turned a little idea into a neighbourhood favourite' : 'given you plenty of experience for the next batch'}. You sold ${state.totalSold.toLocaleString('en-GB')} cookies and finished with ${money(state.cash)} in the till.`;
    els.resultSold.textContent = state.totalSold.toLocaleString('en-GB');
    els.resultRevenue.textContent = money(state.history.reduce((sum, day) => sum + day.revenue, 0));
    els.resultExpenses.textContent = money(state.history.reduce((sum, day) => sum + day.expenses, 0));
    els.resultProfit.textContent = signedMoney(state.totalProfit);
    els.resultProfit.style.color = state.totalProfit < 0 ? '#bd655d' : '';
    els.resultCash.textContent = money(state.cash);
    $('dismiss-results').innerHTML = 'Start a fresh shop <span aria-hidden="true">↺</span>';
  }

  function advanceDay() {
    if (!latestDay) return;
    if (state.day > DAYS) {
      resetGame(false);
      return;
    }
    els.results.hidden = true;
    els.results.dataset.finalShown = 'false';
    latestDay = null;
    render();
    $('decision-heading').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function submitPlan(event) {
    event.preventDefault();
    if (state.day > DAYS) return;
    const { bake, price, ads, variety, spend } = planValues();
    if (spend > state.cash + 0.001) {
      els.error.textContent = 'That plan is a little over budget. Adjust your batch or advertising and try again.';
      return;
    }
    els.error.textContent = '';
    const demand = customerDemand(state.day, variety, price, ads);
    const sold = Math.min(bake, demand);
    const revenue = Math.round(sold * price * 100) / 100;
    const expenses = Math.round(spend * 100) / 100;
    const profit = Math.round((revenue - expenses) * 100) / 100;
    const day = { day: state.day, baked: bake, sold, price, ads, varietyId: variety.id, varietyName: variety.name, varietyShortName: variety.shortName, varietyEmoji: variety.emoji, unitCost: variety.cost, revenue, expenses, profit, cashAfter: Math.round((state.cash + profit) * 100) / 100, demand };
    state.cash = Math.max(0, day.cashAfter);
    state.totalProfit = Math.round((state.totalProfit + profit) * 100) / 100;
    state.totalSold += sold;
    const satisfaction = price <= 1.5 ? 1 : Math.max(0.15, 1 - (price - 1.5) * 0.6);
    state.reputation = Math.min(100, Math.max(0, state.reputation + (sold >= demand * 0.75 ? 2 : 0) + (sold === bake && bake > 0 ? 1 : 0) - (sold < bake * 0.45 ? 1 : 0)) * satisfaction);
    state.history.push(day);
    state.day += 1;
    state.lastPlan = { bake, price, ads, varietyId: variety.id };
    if (day.day === DAYS) latestDay = day;
    saveState();
    render();
    if (day.day !== DAYS) showRecap(day);
    els.results.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function resetGame(confirm = true) {
    if (confirm && state.history.length && !window.confirm('Start a fresh shop? Your current 30-day run will be cleared.')) return;
    state = { day: 1, cash: STARTING_CASH, totalProfit: 0, totalSold: 0, reputation: 0, history: [], lastPlan: null };
    latestDay = null;
    els.results.hidden = true;
    els.results.dataset.finalShown = 'false';
    els.bake.value = '100';
    els.price.value = '1.50';
    els.varietyButtons.forEach((button) => button.classList.toggle('selected', button.dataset.variety === 'classic'));
    els.adBudget.value = '5';
    els.form.hidden = false;
    $('dismiss-results').innerHTML = 'Lovely, on to tomorrow <span aria-hidden="true">→</span>';
    saveState();
    render();
    notify('A fresh tray, a fresh start. Good luck!');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function notify(message) {
    els.toast.textContent = message;
    els.toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('visible'), 2600);
  }

  els.bake.addEventListener('input', updatePlan);
  els.varietyButtons.forEach((button) => button.addEventListener('click', () => {
    const variety = VARIETIES.find((option) => option.id === button.dataset.variety);
    if (!variety) return;
    els.varietyButtons.forEach((option) => option.classList.toggle('selected', option === button));
    els.price.value = variety.price.toFixed(2);
    updatePlan();
  }));
  els.price.addEventListener('input', () => {
    const value = Math.round(Math.max(0.5, Math.min(5, Number(els.price.value) || 0.5)) * 100) / 100;
    els.price.value = value.toFixed(2);
    updatePlan();
  });
  els.priceRange.addEventListener('input', () => { els.price.value = Number(els.priceRange.value).toFixed(2); updatePlan(); });
  els.adButtons.forEach((button) => button.addEventListener('click', () => { els.adBudget.value = button.dataset.ad; updatePlan(); }));
  els.form.addEventListener('submit', submitPlan);
  $('dismiss-results').addEventListener('click', advanceDay);
  els.reset.addEventListener('click', () => resetGame(true));
  $('help-button').addEventListener('click', () => els.dialog.showModal());
  $('close-help').addEventListener('click', () => els.dialog.close());
  $('help-done').addEventListener('click', () => els.dialog.close());
  els.dialog.addEventListener('click', (event) => { if (event.target === els.dialog) els.dialog.close(); });

  if (state.lastPlan && state.day <= DAYS) {
    els.bake.value = String(state.lastPlan.bake);
    const savedVariety = state.lastPlan.varietyId || 'classic';
    els.varietyButtons.forEach((button) => button.classList.toggle('selected', button.dataset.variety === savedVariety));
    els.price.value = Number(state.lastPlan.price ?? (VARIETIES.find((variety) => variety.id === savedVariety) || VARIETIES[0]).price).toFixed(2);
    els.adBudget.value = String(state.lastPlan.ads);
  }
  render();
  if (state.history.length && state.day <= DAYS) {
    const last = state.history[state.history.length - 1];
    showRecap(last);
  } else if (state.day > DAYS) {
    latestDay = { day: DAYS };
    showFinal();
  }
})();
