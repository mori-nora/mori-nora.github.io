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
function dateOption({date, core, bonus}) {
  const [year, , day] = date.split('-');
  const name = new Date(date).toLocaleDateString('en-GB', {month:'long', timeZone:'UTC'});
  const count = core.length + ' words' + (bonus.length ? ' · ' + bonus.length + ' bonus' : '');
  return `<li id="day-${date}" role="option" data-count="${count}"><time datetime="${date}">${Number(day)} <em>${name}</em> ${year}</time></li>`;
}
const panels = `<div class="wm-tabs" role="navigation" aria-label="Waymarks sections">
  <a href="#vocabulary">Vocabulary</a><a href="#listening">IELTS Listening</a>
</div>
<section id="vocabulary" aria-label="Vocabulary">
  <div class="wm-date">
    <div class="wm-picker">
      <button type="button" id="wm-day" role="combobox" aria-label="Lesson date" aria-expanded="false" aria-haspopup="listbox" aria-controls="wm-dates">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round">
          <rect x="2.5" y="4" width="15" height="13.5" rx="1.5"/><path d="M6 2v4m8-4v4M3 8.5h14"/>
          <path d="M10 9.7Q10.5 12.5 13.4 13Q10.5 13.5 10 16.3Q9.5 13.5 6.6 13Q9.5 12.5 10 9.7" fill="currentColor" stroke="none"/>
        </svg>
        <span></span>
        <svg class="wm-chevron" aria-hidden="true" width="12" height="8" viewBox="0 0 12 8" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M1 1.5 6 6.5 11 1.5"/></svg>
      </button>
      <ul id="wm-dates" hidden role="listbox" aria-label="Lesson dates">${lessons.map(dateOption).join('')}</ul>
    </div>
    <span aria-live="polite" id="wm-count"></span>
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
