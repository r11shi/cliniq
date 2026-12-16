from playwright.sync_api import sync_playwright
from med import validate
import subprocess,sys,time
from urllib.request import urlopen
import os
d={'note':'no swelling','ids':[1]}
assert validate(d,{'id':1,'quotes':['no swelling']})
for bad in [{'id':3,'quotes':[]},{'id':1,'quotes':['pain']}]:
    try: validate(d,bad)
    except ValueError: continue
    raise AssertionError()
proc=subprocess.Popen([sys.executable,'server.py'],env={**os.environ,'PORT':'8931','HOST':'127.0.0.1','MED_LOCAL':'0','MED_URL':'','WORKER_KEY':''})
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=['--no-sandbox'])
        page=browser.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('dialog',lambda d:d.accept())
        page.goto('http://127.0.0.1:8931/')
        assert not errors, errors
        page.set_default_timeout(3000)
        assert page.evaluate('Math.abs(evaluate(study.check[0]).p-study.check[1])<1e-10')
        assert page.evaluate('Math.abs(bayes(study.check[0]).at(-1)[1]-study.bayes.check)<1e-10')
        assert page.evaluate('evaluate([null,20,1,130])===null && evaluate([38,20,1,130])===null')
        for i,v in enumerate(page.evaluate('study.check[0]')):
            page.locator('#matrix input').nth(2*i+1).fill(str(v))
        assert page.locator('#score').text_content()=='64.6%'
        page.fill('#note','<b>test</b>')
        assert not page.locator('#story b').count()
        page.click('#ai')
        page.wait_for_selector('text=Unavailable.')
        for lang in ('mr','hi','en'):
            page.select_option('#lang',lang)
            page.set_viewport_size({'width':360,'height':800})
            assert page.evaluate('document.body.scrollWidth<=360')
            assert page.evaluate('t.length===39')
            page.check('#urgent')
            assert not page.locator('.layout').is_visible()
            page.uncheck('#urgent')
        page.locator('#paths button').nth(4).click()
        page.locator('#paths button').first.click()
        assert not page.locator('#matrix').is_visible()
        assert 'nighttime' in page.inner_text('#questions')
        page.click('#clear')
        assert not page.input_value('#note')
        assert not errors, errors
        print('PASS')
finally:
    proc.terminate()
