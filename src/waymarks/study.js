(() => {
  const tabs = document.querySelector('.wm-tabs');
  const vocabulary = document.querySelector('#vocabulary');
  const listening = document.querySelector('#listening');
  const picker = vocabulary.querySelector('#wm-day');
  const phrases = vocabulary.querySelector('#wm-phrases');
  const modes = vocabulary.querySelectorAll('[data-mode]');
  const tables = [...vocabulary.querySelectorAll('table')];
  let active;
  let mode = 'all';

  function syncSection() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const audio = id === 'main' ? vocabulary.hidden : !!target && listening.contains(target);
    // When a saved hash opens a hidden section the native anchor scroll can run too early.
    const jump = audio && listening.hidden && target && target !== listening;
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

  // Only the text becomes invisible. Its original line boxes still determine the row height.
  function flip(button, revealed) {
    const cell = button.parentElement;
    const field = ['English','collocation','Chinese'][cell.cellIndex];
    cell.firstElementChild.style.visibility = revealed ? 'visible' : 'hidden';
    button.setAttribute('aria-expanded',String(revealed));
    button.setAttribute('aria-label',(revealed ? 'Hide ' : 'Reveal ') + field + ', row ' + cell.parentElement.rowIndex);
  }
  function showColumns(onlyPhrases = false) {
    const visible = [mode !== 'zh', phrases.checked, mode !== 'en'];
    active.querySelectorAll('td').forEach(cell => {
      if (onlyPhrases && cell.cellIndex !== 1) return;
      const old = cell.querySelector('button');
      if (visible[cell.cellIndex]) {
        old?.remove();
        cell.firstElementChild.style.visibility = '';
      } else {
        const button = old || document.createElement('button');
        if (!old) cell.append(button);
        flip(button, false);
      }
    });
  }
  vocabulary.addEventListener('click', event => {
    const button = event.target.closest('td button');
    if (button) flip(button, button.getAttribute('aria-expanded') !== 'true');
  });
  function selectMode(value) {
    mode = value;
    for (const toggle of modes) toggle.setAttribute('aria-pressed', String(toggle.dataset.mode === mode));
    phrases.checked = mode === 'all';
    showColumns();
  }
  for (const toggle of modes) toggle.addEventListener('click', () => selectMode(toggle.dataset.mode));
  phrases.onchange = () => showColumns(true);
  function showDay(day) {
    active = tables.find(table => table.dataset.day === day) || tables[0];
    picker.value = active.dataset.day;
    for (const table of tables) table.hidden = table !== active;
    document.querySelector('#wm-count').textContent = picker.selectedOptions[0].dataset.count;
    showColumns();
  }
  picker.addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set('date',picker.value);
    history.replaceState(null, '', url);
    showDay(picker.value);
  });
  phrases.checked = true;
  showDay(new URL(location.href).searchParams.get('date'));
  syncSection();
  document.documentElement.classList.add('wm-ready');
})();
