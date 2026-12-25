// Waymarks has its own listening archive on main. Only replace the marked study sections.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { escape } from 'html-escaper';

const local = name => new URL(name, import.meta.url);
const read = name => readFileSync(local(name), 'utf8');
if (!process.argv[2]) throw Error('Pass the current main/waymarks/index.html as input.');
let page = readFileSync(process.argv[2], 'utf8');

function lesson(file) {
  const date = file.slice(0, 10);
  const day = new Date(date);
  if (day.toISOString().slice(0,10) !== date) throw Error('Invalid date in ' + file);
  const text = read('lessons/' + file).trim();
  const groups = text.split(/^## /m).map(group => group.split(/\r?\n/)
    .filter(line => line.startsWith('|') && !/^\|\s*(English\s*\||---)/.test(line))
    .map(line => {
      const row = line.split('|').slice(1, -1).map(s => s.trim());
      if (row.length !== 3 || row.some(s => !s)) throw Error(file + ' — ' + line);
      return row;
    }));
  const [core, bonus = []] = groups;
  if (!core.length || groups.length > 2) throw Error('Invalid lesson structure in ' + file);
  const label = day.toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  return {date, label, core, bonus};
}
const lessons = readdirSync(local('lessons/')).filter(name => /^\d{4}-\d\d-\d\d\.md$/.test(name)).sort().reverse().map(lesson);
if (!lessons.length) throw Error('No lessons');
const rows = list => list.map(row => '<tr>' + row.map((v,i) =>
  '<td' + (i === 2 ? ' lang="zh-Hans"' : /[a-z]{13,}/i.test(v) ? ' class="long-word"' : '') + '><span>' + escape(v) + '</span></td>'
).join('') + '</tr>').join('\n');

function table({date, label, core, bonus}) {
  return `<table data-day="${date}" aria-label="Vocabulary for ${label}">
    <colgroup><col><col><col></colgroup>
    <thead><tr><th scope="col">English</th><th scope="col">Collocation</th><th scope="col">Chinese</th></tr></thead>
    <tbody>${rows(core)}</tbody>
    ${bonus.length ? '<tbody><tr><th class="label" colspan="3" scope="rowgroup">Bonus reading vocabulary · ' + bonus.length + '</th></tr>' + rows(bonus) + '</tbody>' : ''}
  </table>`;
}
const panels = `<div class="wm-tabs" role="navigation" aria-label="Waymarks sections">
  <a href="#vocabulary">Vocabulary</a><a href="#listening">IELTS Listening</a>
</div>
<section id="vocabulary" aria-label="Vocabulary">
  <div class="wm-date">
    <label>
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.35"><rect x="2.5" y="4" width="15" height="13.5" rx="1.5"/><path d="M6 2v4m8-4v4M3 8.5h14M6 12h1m2 0h1m2 0h1m-7 2.5h1m2 0h1"/></svg>
      <select id="wm-day" aria-label="Lesson date">${lessons.map(d => `<option value="${d.date}" data-count="${d.core.length} words${d.bonus.length ? ' · ' + d.bonus.length + ' bonus' : ''}">${d.label}</option>`).join('')}</select>
    </label>
    <span aria-live="polite" id="wm-count"></span>
  </div>
  <div class="wm-review">
    <div role="group" aria-label="Study mode">
      <button data-mode="all" aria-pressed="true">All</button>
      <button data-mode="en" aria-pressed="false">English only</button>
      <button data-mode="zh" aria-pressed="false">Chinese only</button>
    </div>
    <label><input type="checkbox" id="wm-phrases" checked>Collocations</label>
  </div>
  ${lessons.map(table).join('\n')}
</section>`;
function insert(name, before, html) {
  const start = '<!-- sylva-' + name + ' -->';
  const end = '<!-- end-' + name + ' -->';
  const block = start + html + end;
  if (page.includes(start)) {
    if (!page.includes(end)) throw Error('Missing end marker for ' + name);
    page = page.slice(0,page.indexOf(start)) + block + page.slice(page.indexOf(end) + end.length);
  } else {
    if (!page.includes(before)) throw Error('Missing anchor for ' + name);
    page = page.replace(before, () => block + before);
  }
}
insert('study-style', '</head>', '<style>\n' + read('study.css') + '</style>');
insert('study', '<article id="listening"', panels);
insert('review', '</main>', '<script>\n' + read('study.js') + '</script>');
mkdirSync('dist/waymarks', {recursive:true});
writeFileSync('dist/waymarks/index.html', page);
