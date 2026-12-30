"""Plays the packaged game in Chrome with a synthetic camera, through normal clicks.
Usage: python3 browser_test.py DanceKid.apk [screenshot.png]"""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys
from playwright.sync_api import sync_playwright

with TemporaryDirectory() as tmp, ZipFile(sys.argv[1]) as apk, sync_playwright() as pw:
    for name in apk.namelist():
        if name.startswith('assets/'):
            apk.extract(name, tmp)
    browser = pw.chromium.launch(channel='chrome', args=[
        '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
        '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 880, 'height': 396})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(60000)

    def wait(expression):
        for _ in range(600):
            if page.evaluate(expression):
                return
            page.wait_for_timeout(100)
        raise AssertionError((expression, errors, page.locator('body').inner_text()))

    def finish_song():
        wait('playing&&audio.currentTime>2')
        page.evaluate('audio.currentTime=audio.duration-1')
        page.wait_for_selector('#end')

    page.goto((Path(tmp) / 'assets/index.html').as_uri())
    wait('stage.scenery[0]&&audio.src.startsWith("blob:")')
    # First song: calibration, dance, pause, clip
    page.click('#next')
    page.click('#start')
    wait('camera.calibrated')
    page.click('#start')
    wait('playing&&recorder.rec&&camera.fresh>3&&audio.currentTime>4')
    assert page.evaluate("getComputedStyle($('live')).visibility") == 'visible'
    if len(sys.argv) > 2:
        page.screenshot(path=sys.argv[2])
    page.click('#pause')
    page.click('#resume')
    finish_song()
    wait('recorder.clip&&recorder.clip.size>10000')
    # Second song: no new calibration
    page.click('#end .back')
    page.click('#songs button:nth-child(3)')
    page.click('#next')
    wait("state==='hud'&&scored")
    finish_song()
    page.click('#end .back')
    # Asking for a calibration brings it back, and the game also runs without a camera
    page.click('#recalibrate')
    wait("state==='setup'&&!camera.calibrated")
    page.click('#setup .back')
    page.click('#free')
    wait('playing&&!scored&&audio.currentTime>1')
    # Kata: filmed guardians, same calibration rules, the whole show is recorded
    page.click('#pause')
    page.click('#hold .back')
    page.click('#modeKata')
    wait('song.kata&&audio.src.startsWith("blob:")')
    page.click('#next')
    page.click('#start')
    wait('camera.calibrated')
    page.click('#start')
    wait('playing&&kata.filmed&&kata.ready&&stage.absent&&!!recorder.rec')
    # Exercise all transformations from the actual song clock, shader programs and draw calls.
    wait("kata.level<0.4 && !!stage.programs.costume")
    assert page.evaluate("kata.bolts.length===0")
    page.evaluate('audio.currentTime=18')
    wait('kata.level>.92 && kata.level<1.5')
    assert page.evaluate("kata.bolts.length===0")
    page.evaluate('audio.currentTime=34')
    wait('kata.level>1.8')
    page.evaluate('audio.currentTime=48')
    wait('kata.level>2.65 && kata.p.orb>.15 && stage.coached')
    assert page.evaluate('stage.coach.data===COACH_DATA && stage.coachGold>.95')
    wait('kata.coachOrb()[0] < stage.coach.home[0]-.12 && kata.p.orb>.4')
    if len(sys.argv)>2:
        page.screenshot(path=sys.argv[2].replace('.png','-charge.png'))
    page.evaluate('audio.currentTime=53')
    wait('kata.p.beam>.8 && kata.coachOrb()[0]>stage.coach.home[0]+.2')
    if len(sys.argv)>2:
        page.screenshot(path=sys.argv[2].replace('.png','-wave.png'))
    page.evaluate('audio.currentTime=69')
    wait('stage.mood>.2')
    if len(sys.argv) > 2:
        page.screenshot(path=sys.argv[2].replace('.png', '-kata.png'))
    finish_song()
    wait('recorder.clip&&recorder.clip.size>10000')
    assert not page.evaluate('stage.absent')
    assert not errors, errors
    print('PASS menu, calibration, dance, live view, clip, second song without calibration, recalibration, free mode, filmed kata')
    browser.close()
