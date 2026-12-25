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
      const old = cell.querySelector('button');
      // Outside 22 December only a covered column needs individual answer buttons.
      if (open && active !== inkTable) {
        old?.remove();
        cell.firstElementChild.style.visibility = '';
      } else {
        const button = old || document.createElement('button');
        if (!old) cell.append(button);
        flip(button, open);
      }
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
    if (active === inkTable) ink(button.previousElementSibling, reveal);
    flip(button, reveal);

    // Individual overrides leave the column setting alone until all rows agree.
    const index = button.parentElement.cellIndex;
    const cells = active.querySelectorAll('td:nth-child(' + (index + 1) + ')');
    const uniform = [...cells].every(cell => {
      const control = cell.querySelector('button');
      return control ? control.getAttribute('aria-expanded') === String(reveal) : reveal;
    });
    if (uniform) setDot(active.tHead.rows[0].cells[index].firstElementChild, reveal);
  });
  function showDay(day) {
    finishInk();
    active = tables.find(table => table.dataset.day === day) || tables[0];
    picker.value = active.dataset.day;
    for (const table of tables) table.hidden = table !== active;
    document.querySelector('#wm-count').textContent = picker.selectedOptions[0].dataset.count;
    for (const header of active.tHead.rows[0].cells) setColumn(header, true);
  }
  picker.addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set('date',picker.value);
    history.replaceState(null, '', url);
    showDay(picker.value);
  });
  showDay(new URL(location.href).searchParams.get('date'));
  syncSection();
  document.documentElement.classList.add('wm-ready');
})();
