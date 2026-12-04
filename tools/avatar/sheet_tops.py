# 의상 전체를 여러 옷 색·피부색으로 한 장에 그려요 → /tmp/avt/tops_<색>_<피부>.png
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); A=b.new_page(viewport={'width':1060,'height':240})
    for tc,sk in [('', '2'), ('f3d250','6'), ('f2f2f2','2'), ('1d1d22','4'), ('7ec8f0','6')]:
        A.goto(f'http://localhost:8770/avtest.html?tc={tc}&sk={sk}'); A.wait_for_timeout(1800); A.screenshot(path=f'/tmp/avt/tops_{tc or "orig"}_{sk}.png')
