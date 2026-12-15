const drawing={
  edit:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
  delete:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'
};
export function tools(onEdit:()=>void,onDelete:()=>void){
  const bar=document.createElement('div');
  bar.className='entry-tools';
  for(const key of ['edit','delete'] as const){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.action=key;
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+drawing[key]+'"/></svg>';
    button.append(key==='edit'?'Edit':'Delete');
    button.onclick=key==='edit'?onEdit:onDelete;
    bar.append(button);
  }
  return bar;
}
