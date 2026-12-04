import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for s,n in [('f',18),('m',12)]:
        A=b.new_page(viewport={'width':1300,'height':119*n}); A.goto(f'http://localhost:8770/avtest.html?s={s}'); A.wait_for_timeout(3000); A.screenshot(path=f'/tmp/avt/hat_{s}{sys.argv[1] if len(sys.argv)>1 else ""}.png')
