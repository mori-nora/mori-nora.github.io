(() => {
  const tabs = document.querySelector('.wm-tabs');
  const vocabulary = document.querySelector('#vocabulary');
  const listening = document.querySelector('#listening');
  const picker = vocabulary.querySelector('#wm-day');
  const tables = [...vocabulary.querySelectorAll('table')];
  const inkTable = vocabulary.querySelector('table[data-day="2026-12-22"]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active;

  function syncSection() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const audio = id === 'main' ? vocabulary.hidden : !!target && listening.contains(target);
    // When a saved hash opens a hidden section the native anchor scroll can run too early.
    const jump = audio && listening.hidden && target && target !== listening;
    if (audio) finishInk();
    listening.hidden = !audio;
    vocabulary.hidden = audio;
    if (jump) target.scrollIntoView();
    for (const tab of tabs.querySelectorAll('a')) {
      if (tab.hash === (audio ? '#listening' : '#vocabulary')) tab.setAttribute('aria-current','page');
      else tab.removeAttribute('aria-current');
    }
  }
  tabs.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.button || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    syncSection();
  });
  window.addEventListener('hashchange', syncSection);
  window.addEventListener('popstate', syncSection);

  // Preserve the final state in the DOM. The animation only changes the paint.
  const wet = new Map();
  function finishCell(text) {
    const running = wet.get(text);
    if (!running) return;
    text.style.visibility = running.reveal ? 'visible' : 'hidden';
    running.animation.cancel();
    wet.delete(text);
  }
  function finishInk() {
    for (const text of wet.keys()) finishCell(text);
  }
  reduced.addEventListener?.('change', finishInk);

  function ink(text, reveal, delay = 0) {
    if (reduced.matches || !text.animate) return;
    const previous = wet.get(text);
    const from = previous ? Number(getComputedStyle(text).opacity) : (reveal ? 0 : 1);
    previous?.animation.cancel();
    // WebKit can freeze a fade on a hidden inline element. Hide only after the ink clears.
    text.style.visibility = 'visible';
    const pigment = opacity => ({ opacity, filter: 'blur(' + (1 - opacity) * 2.8 + 'px)' });
    const animation = text.animate([pigment(from), pigment(reveal ? 1 : 0)], {
      duration: reveal ? 390 : 270, delay, fill: 'both',
      easing: reveal ? 'cubic-bezier(.25,.1,.22,1)' : 'ease-in-out'
    });
    wet.set(text, { animation, reveal });
    animation.onfinish = () => {
      if (wet.get(text)?.animation === animation) finishCell(text);
    };
  }

  // Only the text becomes invisible. Its original line boxes still determine the row height.
  function flip(button, revealed) {
    const cell = button.parentElement;
    const field = ['English','collocation','Chinese'][cell.cellIndex];
    cell.firstElementChild.style.visibility = revealed || wet.has(cell.firstElementChild) ? 'visible' : 'hidden';
    button.setAttribute('aria-expanded',String(revealed));
    button.setAttribute('aria-label',(revealed ? 'Hide ' : 'Reveal ') + field + ', row ' + cell.parentElement.rowIndex);
  }
  function setDot(button, open) {
    button.setAttribute('aria-pressed', String(open));
    button.title = (open ? 'Hide ' : 'Show ') + button.textContent + ' column';
  }

  function setColumn(header, open, animate = false) {
    const cells = [...active.querySelectorAll('td:nth-child(' + (header.cellIndex + 1) + ')')];
    // Finish only this column so adjacent columns can unfold independently.
    for (const cell of cells) finishCell(cell.firstElementChild);
    let answers = [];
    if (open && animate && !reduced.matches) {
      const top = Math.max(0, header.getBoundingClientRect().bottom);
      answers = cells.filter(cell => {
        if (cell.firstElementChild.style.visibility !== 'hidden') return false;
        const box = cell.getBoundingClientRect();
        return box.bottom > top && box.top < innerHeight;
      });
    }
    setDot(header.firstElementChild, open);
    for (const cell of cells) {
      let button = cell.querySelector('button');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        cell.append(button);
      }
      flip(button, open);
    }
    const step = Math.min(55, 380 / Math.max(1, answers.length - 1));
    answers.forEach((cell, index) => ink(cell.firstElementChild, true, index * step));
  }

  // The full heading is a touch target. The indicator itself stays small.
  for (const header of vocabulary.querySelectorAll('thead th')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = header.textContent;
    button.setAttribute('aria-label', header.textContent + ' column');
    header.replaceChildren(button);
    button.addEventListener('click', () => {
      setColumn(header, button.getAttribute('aria-pressed') !== 'true', true);
    });
  }
  vocabulary.addEventListener('click', event => {
    const button = event.target.closest('td button');
    if (!button) return;
    const reveal = button.getAttribute('aria-expanded') !== 'true';
    const text = button.previousElementSibling;
    if (active === inkTable) ink(text, reveal);
    else finishCell(text); // A tap takes precedence over a pending column reveal.
    flip(button, reveal);

    // Individual overrides leave the column setting alone until all rows agree.
    const index = button.parentElement.cellIndex;
    const uniform = !active.querySelector('td:nth-child(' + (index + 1) + ') button[aria-expanded="' + !reveal + '"]');
    if (uniform) setDot(active.tHead.rows[0].cells[index].firstElementChild, reveal);
  });

  // Focus stays on the date control while the listbox tracks the keyboard cursor.
  const list = vocabulary.querySelector('#wm-dates');
  const options = [...list.children];
  let cursor = 0;
  function showDay(day) {
    const next = tables.find(table => table.dataset.day === day) || tables[0];
    if (next === active) return;
    finishInk();
    active = next;
    picker.value = active.dataset.day;
    for (const table of tables) table.hidden = table !== active;
    const selected = options[tables.indexOf(active)];
    for (const option of options) option.setAttribute('aria-selected', String(option === selected));
    picker.querySelector('span').replaceChildren(selected.firstElementChild.cloneNode(true));
    picker.setAttribute('aria-label', 'Lesson date, ' + selected.textContent);
    document.querySelector('#wm-count').textContent = selected.dataset.count;
    for (const header of active.tHead.rows[0].cells) setColumn(header, true);
  }

  function moveCursor(index, keyboard = true) {
    options[cursor].removeAttribute('data-cursor');
    cursor = Math.max(0, Math.min(index, options.length - 1));
    const option = options[cursor];
    option.toggleAttribute('data-cursor', keyboard);
    picker.setAttribute('aria-activedescendant', option.id);
    const top = option.offsetTop - 5;
    const bottom = top + option.offsetHeight + 10;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }

  function placeDates() {
    if (list.hidden) return;
    const rect = picker.getBoundingClientRect();
    const below = innerHeight - rect.bottom;
    const above = below < Math.min(list.scrollHeight + 16, 240) && rect.top > below;
    list.classList.toggle('above', above);
    list.style.setProperty('--room', Math.max(60, (above ? rect.top : below) - 14) + 'px');
  }
  function openDates() {
    picker.focus({preventScroll:true});
    list.hidden = false;
    picker.setAttribute('aria-expanded','true');
    placeDates();
    moveCursor(tables.indexOf(active), false);
  }
  function closeDates() {
    if (list.hidden) return;
    list.hidden = true;
    picker.setAttribute('aria-expanded','false');
    picker.removeAttribute('aria-activedescendant');
    options[cursor].removeAttribute('data-cursor');
  }
  function chooseDay(option) {
    const day = option.querySelector('time').dateTime;
    closeDates();
    picker.focus({preventScroll:true});
    if (day === picker.value) return;
    const url = new URL(location.href);
    url.searchParams.set('date',day);
    history.replaceState(null, '', url);
    showDay(day);
  }
  picker.addEventListener('click', () => list.hidden ? openDates() : closeDates());
  list.addEventListener('click', event => {
    const option = event.target.closest('[role=option]');
    if (option) chooseDay(option);
  });
  picker.addEventListener('keydown', event => {
    const key = event.key;
    if (key === 'Tab') { closeDates(); return; }
    if (key === 'Escape' && !list.hidden) {
      event.preventDefault();
      closeDates();
      return;
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (!event.repeat) list.hidden ? openDates() : chooseDay(options[cursor]);
      return;
    }
    if (!['ArrowDown','ArrowUp','Home','End'].includes(key)) return;
    event.preventDefault();
    if (list.hidden) openDates();
    if (key === 'Home' || key === 'End') moveCursor(key === 'Home' ? 0 : options.length - 1);
    else moveCursor(cursor + (key === 'ArrowDown' ? 1 : -1));
  });
  function dismissOutside(event) {
    if (!list.hidden && !picker.parentElement.contains(event.target)) closeDates();
  }
  document.addEventListener('pointerdown', dismissOutside);
  document.addEventListener('focusin', dismissOutside);
  window.addEventListener('resize', placeDates);
  window.addEventListener('popstate', () => {
    closeDates();
    showDay(new URL(location.href).searchParams.get('date'));
  });
  showDay(new URL(location.href).searchParams.get('date'));
  syncSection();
  document.documentElement.classList.add('wm-ready');
})();
