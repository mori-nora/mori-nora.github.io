import {micromark} from 'micromark';
import {gfm, gfmHtml} from 'micromark-extension-gfm';
import {unescape} from 'html-escaper';

// Only renderer output may be inserted as HTML. Keep HTML and unsafe protocols disabled.
const options = {
  allowDangerousHtml:false,
  allowDangerousProtocol:false,
  extensions:[gfm()],
  htmlExtensions:[gfmHtml()]
};
export function markdown(source:string){
  return micromark(source,options);
}

// Summaries are plain text so links never nest inside a row's button or link.
export function summary(source:string){
  return unescape(markdown(source)
    .replace(/<img [^>]*?alt="([^"]*)"[^>]*>/g,'$1')
    .replace(/<\/?(?:p|li|h[1-6]|br|td|th|pre)\b[^>]*>/g,' ')
    .replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
}
