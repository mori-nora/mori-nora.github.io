import { getCollection } from 'astro:content';
export async function archive() {
  const entries = await getCollection('excerpts');
  return entries.sort((a,b) =>
    (Date.parse(b.data.createdAt||b.data.collected||'')||0)-(Date.parse(a.data.createdAt||a.data.collected||'')||0) || a.id.localeCompare(b.id));
}

// Use the same stable key on the homepage, in the archive and on the reading page.
export function original(entry:import('astro:content').CollectionEntry<'excerpts'>) {
  const {collected,createdAt,...fields}=entry.data;
  return JSON.stringify({...fields,body:entry.body?.replace(/^\r?\n|\r?\n$/g,'')||'',kind:'commonplace',
    id:'excerpt:'+entry.id,createdAt:createdAt||collected||''});
}
