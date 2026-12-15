"""Playwright smoke tests. Point SYLVA_URL at a local production preview."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("SYLVA_URL", "http://127.0.0.1:3000/")
captures = os.getenv("SYLVA_CAPTURES")

def test(engine, device):
    options = {}
    if engine.name == "chromium" and os.getenv("CHROMIUM_PATH"):
        options["executable_path"] = os.environ["CHROMIUM_PATH"]
    if engine.name == "webkit" and os.getenv("WEBKIT_PATH"):
        options["executable_path"] = os.environ["WEBKIT_PATH"]
    browser = engine.launch(**options)
    page = browser.new_page(**device)
    page.set_default_timeout(6000)
    problems = []
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.on("response", lambda r: problems.append(r.url) if r.status >= 400 else None)
    ev = page.evaluate
    loc = page.locator
    press = page.tap if device.get("has_touch") else page.click
    def shot(name):
        if captures:
            page.screenshot(path=str(Path(captures)/(engine.name+'-'+name+'.png')),scale='css')
    def settle():
        page.wait_for_function("!document.documentElement.hasAttribute('data-eclipse')")
    def focus(selector):
        loc(selector).focus()
        page.keyboard.press('Enter')
    try:
        page.add_init_script("""window.seen = [];
        document.addEventListener('animationstart', e => seen.push(e.animationName));
        new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{
          if(n.nodeType===1 && n.matches('.ink-point,.ink-field')) seen.push(n.className);
        }))).observe(document,{subtree:true,childList:true})""")
        page.goto(base)
        ev("document.fonts.ready")
        print(engine.name,browser.version,ev("[!!document.startViewTransition, !!window.PageRevealEvent]"))
        shot("home")
        for dark in [True,False]:
            ev("scrollTo(0,20)")
            before=ev("scrollY")
            press("#theme")
            expect(loc("#theme")).to_have_attribute("aria-pressed",str(dark).lower())
            settle()
            assert abs(ev("scrollY")-before)<2
            print('theme',dark,ev('seen.slice(-4)'))
            if ev("!!document.startViewTransition && CSS.supports('selector(::view-transition-new(root))')"):
                assert 'eclipse' in ev('seen') and 'half-turn' in ev('seen')
            shot("night" if dark else "day")
            ev('scrollTo(0,0)')
            if not device.get("has_touch"):
                for symbol in ('.feather','.laurel','.asteroid'):
                    page.hover(symbol)
                    assert loc(symbol+' svg').evaluate("e=>e.getAnimations().length>0"),symbol
            focus('.asteroid')
            expect(loc('#nb-title')).to_be_focused()
            press('[data-kind=commonplace]')
            page.fill('#md-body','A **test** entry')
            page.once("dialog",lambda d:d.dismiss())
            page.keyboard.press('Escape')
            expect(loc('#md-body')).to_have_value('A **test** entry')
            ev("window.realOpen=IDBFactory.prototype.open; IDBFactory.prototype.open=()=>{throw Error('Unavailable')};seen=[]")
            press('#editor .primary')
            expect(loc('#nb-error')).to_contain_text('Could not save')
            assert 'ink-point' not in ev('seen')
            ev("IDBFactory.prototype.open=window.realOpen;true")
            press('#editor .primary')
            expect(loc("#saved")).to_be_visible()
            expect(loc('#record strong')).to_have_text('test')
            assert 'ink-point' in ev('seen')
            page.keyboard.press('Escape')
            expect(loc('.asteroid')).to_be_focused()
            assert 'ink-field' in ev('seen')
            page.wait_for_function("!document.querySelector('.ink-field,.ink-point')")
            assert ev("document.documentElement.scrollWidth<=innerWidth")
            ev('seen=[]')
            press('.device .local-open')
            page.once("dialog",lambda d:d.accept())
            press('#remove')
            expect(loc('dialog[open]')).to_have_count(0)
            expect(loc('.device')).to_have_count(0)
            assert not any(e.startswith('ink-') for e in ev('seen'))
        ev("for(let i=0;i<6;i++) document.querySelector('#theme').click()")
        settle()
        expect(loc('#theme')).to_have_attribute('aria-pressed','false')
        page.reload()
        expect(loc('#theme')).to_have_attribute('aria-pressed','false')
        press('.feather')
        page.wait_for_url(base+'commonplace/')
        page.fill('#query','Browne')
        expect(loc('#count')).to_have_text('1 excerpt')
        page.wait_for_timeout(450)
        print('navigation/search',ev('seen'))
        shot('archive')
        ev("document.querySelector('#order').focus()")
        assert ev("document.querySelector('.chronology svg').getAnimations().length>0")
        press('#entries article>a')
        page.wait_for_url(base+'commonplace/urne-buriall/')
        expect(loc('.reading blockquote')).to_contain_text('Patroclus')
        page.go_back()
        expect(loc('#query')).to_have_value('Browne')
        page.goto(base+'library/')
        focus('.blank .new-entry')
        expect(loc('#editor')).to_be_visible()
        page.keyboard.press('Escape')
        page.emulate_media(reduced_motion='reduce')
        page.goto(base)
        press('#theme')
        press('.asteroid')
        page.keyboard.press('Escape')
        expect(loc('dialog[open]')).to_have_count(0)
        assert ev('seen.length===0'),ev('seen')
        assert ev("document.getAnimations().length===0")
        page.emulate_media(reduced_motion='no-preference')
        ev("Object.defineProperty(document,'startViewTransition',{value:undefined,configurable:true})")
        press('#theme')
        expect(loc('#theme')).to_have_attribute('aria-pressed','false')
        page.wait_for_function("!document.documentElement.hasAttribute('data-settle')")
        print('fallback',ev("seen"))
        assert not problems,problems
        print(engine.name,'PASS')
    except Exception:
        print('problems',problems,ev('seen'),page.url)
        shot('failure')
        raise
    finally:
        browser.close()

with sync_playwright() as p:
    for name in sys.argv[1:] or ['chromium','firefox','webkit']:
        mobile = name in ['webkit','mobile']
        test(getattr(p, 'chromium' if name=='mobile' else name),
             p.devices["iPhone 13"] if mobile else dict(viewport={'width':1280,'height':780}))
