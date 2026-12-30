"""Run the packaged game in Chrome with a synthetic camera and normal UI clicks."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
import sys

with TemporaryDirectory() as tmp, ZipFile(sys.argv[1]) as apk, sync_playwright() as pw:
    for name in apk.namelist():
        if name.startswith('assets/'):
            apk.extract(name,tmp)
    browser = pw.chromium.launch(channel='chrome',args=[
        '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',
        '--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(viewport={'width':880,'height':394})
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.set_default_timeout(16000)
    def wait_until(expression):
        for _ in range(150):
            if page.evaluate(expression):
                return
            page.wait_for_timeout(100)
        raise AssertionError((expression,errors,page.locator('body').inner_text()))
    page.goto((Path(tmp)/'assets/index.html').as_uri())
    wait_until("document.querySelector('canvas').getContext('2d').getImageData(25,25,1,1).data[3]===255")
    page.click('#next')
    wait_until("document.querySelector('video').readyState>=2")
    page.click('#start')
    page.get_by_role('button',name='Danser !').click()
    wait_until("document.querySelector('audio').currentTime>0.3")
    page.click('#pause')
    page.click('#resume')
    page.evaluate("document.querySelector('audio').currentTime=document.querySelector('audio').duration-0.4")
    page.wait_for_selector('#end')
    page.click('#end .back')
    page.click('#next')
    page.click('#free')
    wait_until("document.querySelector('audio').currentTime>0.3")
    assert not errors,errors
    print('Packaged assets passed Chrome smoke test with simulated camera')
    browser.close()
