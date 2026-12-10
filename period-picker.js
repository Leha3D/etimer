/* Calendar controls use the app language even when the device uses another one. */
window.ETimerPeriodPicker = function (host, {mode, minYear, maxYear, onSelect}) {
  const dayMode = mode === 'day';
  const labels = {
    en: ['Month', 'Year', 'Previous month', 'Next month', 'Previous year', 'Next year'],
    ru: ['Месяц', 'Год', 'Предыдущий месяц', 'Следующий месяц', 'Предыдущий год', 'Следующий год'],
    et: ['Kuu', 'Aasta', 'Eelmine kuu', 'Järgmine kuu', 'Eelmine aasta', 'Järgmine aasta']
  };
  host.innerHTML = `<button type="button" class="period-trigger" aria-expanded="false">
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/></svg>
    <span></span></button><div class="period-panel" hidden><div class="period-nav">
    <button type="button" data-move="-1">‹</button><select></select><input type="text" inputmode="numeric" maxlength="4" autocomplete="off">
    <button type="button" data-move="1">›</button></div><div class="period-grid"></div></div>`;
  const trigger = host.querySelector('.period-trigger'), caption = trigger.querySelector('span');
  const panel = host.querySelector('.period-panel'), grid = host.querySelector('.period-grid');
  const yearField = panel.querySelector('input'), monthField = panel.querySelector('select');
  const [prev, next] = panel.querySelectorAll('[data-move]');
  trigger.id = host.id + 'Button';
  panel.id = host.id + 'Calendar';
  caption.id = host.id + 'Value';
  trigger.setAttribute('aria-controls', panel.id);
  trigger.setAttribute('aria-labelledby', host.id + 'Label ' + caption.id);
  host.classList.toggle('period-day', dayMode);
  monthField.hidden = !dayMode;
  let value, year, month, dateFormat, shortMonth, weekday;
  const pad = n => String(n).padStart(2, '0');
  const date = (y, m, d = 1) => new Date(Date.UTC(y, m - 1, d));
  function close() {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }
  function draw() {
    yearField.value = String(year);
    monthField.value = String(month);
    prev.disabled = year === minYear && (!dayMode || month === 1);
    next.disabled = year === maxYear && (!dayMode || month === 12);
    grid.replaceChildren();
    if (dayMode) {
      for (let i = 0; i < 7; i++) {
        const label = document.createElement('span');
        label.textContent = weekday.format(date(2024, 1, 1 + i));
        grid.append(label);
      }
    }
    const count = dayMode ? date(year, month + 1, 0).getUTCDate() : 12;
    for (let i = 1; i <= count; i++) {
      const item = document.createElement('button');
      const iso = dayMode ? `${year}-${pad(month)}-${pad(i)}` : `${year}-${pad(i)}`;
      const itemDate = dayMode ? date(year, month, i) : date(year, i);
      item.type = 'button';
      item.dataset.value = iso;
      item.textContent = dayMode ? String(i) : shortMonth.format(itemDate);
      item.setAttribute('aria-label', dateFormat.format(itemDate));
      item.setAttribute('aria-pressed', String(iso === value));
      if (dayMode && i === 1) item.style.gridColumnStart = String((itemDate.getUTCDay()+6)%7+1);
      grid.append(item);
    }
  }
  function set(newValue, language) {
    value = newValue;
    const words = labels[language] || labels.en;
    const locale = {ru:'ru-RU', et:'et-EE', en:'en-GB'}[language] || 'en-GB';
    const formatter = options => new Intl.DateTimeFormat(locale, {...options, timeZone:'UTC'});
    dateFormat = formatter(dayMode ? {day:'numeric', month:'long', year:'numeric'} : {month:'long', year:'numeric'});
    const monthFormat = formatter({month:'long'});
    shortMonth = formatter({month:'short'});
    weekday = formatter({weekday:'short'});
    monthField.setAttribute('aria-label', words[0]);
    yearField.setAttribute('aria-label', words[1]);
    prev.setAttribute('aria-label', words[dayMode ? 2 : 4]);
    next.setAttribute('aria-label', words[dayMode ? 3 : 5]);
    if (dayMode) monthField.replaceChildren(...Array.from({length:12}, (_, i) =>
      new Option(monthFormat.format(date(2024, i+1)), String(i+1))));
    const [y, m, d] = value.split('-').map(Number);
    caption.textContent = dateFormat.format(date(y, m, d));
    close();
  }
  trigger.onclick = () => {
    if (!panel.hidden) { close(); return; }
    [year, month] = value.split('-').map(Number);
    draw();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    grid.querySelector('[aria-pressed="true"]')?.focus();
  };
  for (const button of [prev, next]) button.onclick = () => {
    const delta = Number(button.dataset.move);
    const target = dayMode ? date(year, month + delta) : date(year + delta, month);
    year = target.getUTCFullYear(); month = target.getUTCMonth() + 1;
    draw();
  };
  monthField.onchange = () => { month = Number(monthField.value); draw(); };
  yearField.oninput = () => {
    const entered = Number(yearField.value);
    if (/^\d{4}$/.test(yearField.value) && entered >= minYear && entered <= maxYear && entered !== year) {
      year = entered; draw();
    }
  };
  yearField.onchange = () => { yearField.value = String(year); };
  yearField.onkeydown = event => {
    if (event.key === 'Enter') { event.preventDefault(); yearField.onchange(); grid.querySelector('button').focus(); }
  };
  grid.onclick = event => {
    const item = event.target.closest('button[data-value]');
    if (!item) return;
    const selected = item.dataset.value;
    if (selected !== value && onSelect(selected) !== false) {
      value = selected;
      const [y, m, d] = value.split('-').map(Number);
      caption.textContent = dateFormat.format(date(y, m, d));
    }
    close(); trigger.focus();
  };
  host.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.preventDefault(); event.stopPropagation(); close(); trigger.focus();
    }
  });
  // Internal navigation does not commit a new report filter.
  host.addEventListener('change', event => event.stopPropagation());
  host.addEventListener('focusout', event => {
    if (event.relatedTarget && !host.contains(event.relatedTarget)) close();
  });
  (host.closest('[role="dialog"],dialog') || document).addEventListener('pointerdown', event => {
    if (!host.contains(event.target)) close();
  });
  return {set, close};
};
