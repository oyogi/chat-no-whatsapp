"""Smoke-test an unmodified ChatNoWhatsapp XPI in a disposable real Firefox profile.

All https://chatgpt.com responses are synthetic fixtures intercepted by
WebDriver BiDi. This does not sign in or test the live ChatGPT application.

Install tests/requirements-firefox.txt, build the package, and run:
python3 tests/firefox-smoke.py --firefox /path/to/firefox --geckodriver /path/to/geckodriver
"""
from pathlib import Path
import argparse
import hashlib
import json
import re
import shutil
import zipfile
from urllib.parse import urlsplit

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.support.ui import Select, WebDriverWait


REPO = Path(__file__).resolve().parents[1]
source_manifest = json.loads((REPO / "extension/manifest.json").read_text(encoding="utf-8"))
parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument("--firefox", default="firefox", help="Firefox executable path or command on PATH (default: firefox)")
parser.add_argument("--geckodriver", default="geckodriver", help="Geckodriver executable path or command on PATH (default: geckodriver)")
parser.add_argument("--package", type=Path, default=REPO / "dist" / f"chat-no-whatsapp-{source_manifest['version']}.xpi", help="Unmodified XPI to install (default: dist package matching extension/manifest.json)")
parser.add_argument("--output", type=Path, default=REPO / "test-results/firefox-smoke", help="Directory for JSON results, logs and screenshots")
args = parser.parse_args()


def executable(value):
    resolved = shutil.which(value)
    if resolved is None:
        parser.error(f"Executable not found or not executable: {value}")
    return str(Path(resolved).resolve())


FIREFOX = executable(args.firefox)
GECKODRIVER = executable(args.geckodriver)
PACKAGE = args.package.resolve()
if not PACKAGE.is_file():
    parser.error(f"Package not found: {PACKAGE}. Run npm run build first.")
OUTPUT = args.output.resolve()
OUTPUT.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(PACKAGE) as archive:
    manifest = json.loads(archive.read("manifest.json"))
expected_id = manifest["browser_specific_settings"]["gecko"]["id"]
classic = (REPO / "tests/fixtures/classic-chat.html").read_text(encoding="utf-8")
work = (REPO / "tests/fixtures/work-home.html").read_text(encoding="utf-8")
work_thread = (REPO / "tests/fixtures/work-thread.html").read_text(encoding="utf-8")
checks = []
served = []
blocked = []


def passed(name, details=None):
    entry = {"check": name, "passed": True}
    if details is not None:
        entry["details"] = details
    checks.append(entry)
    print(json.dumps(entry, ensure_ascii=False), flush=True)


options = Options()
options.binary_location = FIREFOX
options.add_argument("-headless")
options.enable_bidi = True
options.accept_insecure_certs = False
# Official geckodriver flag required by current Firefox for extension-page
# automation. It applies only to this newly created test profile/driver.
service = Service(
    GECKODRIVER,
    service_args=["--allow-system-access"],
    log_output=str(OUTPUT / "geckodriver.log"),
)
driver = webdriver.Firefox(service=service, options=options)
wait = WebDriverWait(driver, 15, poll_frequency=0.1)
report = {
    "package": str(PACKAGE),
    "package_sha256": hashlib.sha256(PACKAGE.read_bytes()).hexdigest(),
    "manifest_modified": False,
    "browser": driver.capabilities.get("browserName"),
    "browser_version": driver.capabilities.get("browserVersion"),
    "scope": "Unmodified packaged extension in a disposable Firefox profile; synthetic responses via BiDi, no live ChatGPT account.",
    "checks": checks,
}


def fixture_response(request):
    url = urlsplit(request.url)
    if url.scheme != "https" or url.hostname != "chatgpt.com":
        blocked.append(request.url)
        request.fail()
        return
    served.append(request.url)
    if url.path in ("/fixture-icon.png", "/favicon.ico"):
        request.provide_response(status=204, body="")
    elif url.path in ("/", "/auth/login"):
        html = work if url.query == "fixture=work" else work_thread if url.query == "fixture=thread" else classic
        request.provide_response(
            status=200,
            headers={"content-type": "text/html; charset=utf-8"},
            body=html,
        )
    else:
        request.provide_response(status=404, headers={"content-type": "text/plain"}, body="Fixture route not found")


def evaluate(script, *args):
    return driver.execute_script(script, *args)


def storage():
    return driver.execute_async_script(
        "const done=arguments[arguments.length-1];"
        "browser.storage.local.get('chatveilSettings').then(done, error => done({error:String(error)}));"
    ).get("chatveilSettings", {})


def wait_setting(key, value):
    wait.until(lambda _driver: storage().get(key) == value)


def replace_input(element_id, value):
    item = driver.find_element(By.ID, element_id)
    item.click()
    item.send_keys(Keys.CONTROL, "a", Keys.NULL)
    item.send_keys(value)


def tab(handle):
    driver.switch_to.window(handle)


try:
    driver.set_window_size(1440, 1000)
    extension = driver.install_web_extension(str(PACKAGE), permanent=False)
    assert extension.id == expected_id
    passed("temporary installation of actual XPI", {"id": extension.id, "version": manifest["version"]})

    # Control all HTTP(S) requests visible to BiDi in these test browsing
    # contexts. Unexpected origins are failed, never fetched from the network.
    driver.network.add_request_handler(["http://**", "https://**"], fixture_response)
    driver.get("https://chatgpt.com/")
    page_tab = driver.current_window_handle
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-active")') == "true")
    assert evaluate("return window.fixture.editor === document.querySelector('#prompt-textarea')")
    assert evaluate("return document.querySelectorAll('[data-cv-message]').length") == 4
    driver.find_element(By.ID, "prompt-textarea").send_keys("A synthetic draft to preserve")
    assert evaluate('return document.documentElement.getAttribute("data-cv-theme")') == "dark"
    passed("real content script and CSS on intercepted ChatGPT host; default dark")
    driver.save_screenshot(str(OUTPUT / "firefox-classic-default.png"))

    search = driver.find_element(By.CSS_SELECTOR, ".cv-search")
    search.send_keys("cafe")
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-cv-filtered]').length") == 2)
    search.clear()
    # Selenium clear() does not consistently emit the input event for search.
    search.send_keys("x")
    search.send_keys("\ue003")
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-cv-filtered]').length") == 0)
    passed("local accent-insensitive sidebar filtering")

    profile = Path(driver.capabilities["moz:profile"])

    def read_uuid(_driver):
        prefs = (profile / "prefs.js").read_text(encoding="utf-8")
        match = re.search(r'user_pref\("extensions.webextensions.uuids", (".*")\);', prefs)
        return json.loads(json.loads(match[1])).get(extension.id) if match else None

    extension_uuid = wait.until(read_uuid)
    popup_url = f"moz-extension://{extension_uuid}/popup/popup.html"
    driver.switch_to.new_window("tab")
    popup_tab = driver.current_window_handle
    driver.get(popup_url)
    wait.until(lambda _driver: driver.find_element(By.ID, "settings").get_attribute("disabled") is None)
    assert evaluate("return browser.runtime.id") == extension.id
    assert evaluate("return browser.runtime.getManifest().version") == manifest["version"]
    passed("popup runs with real browser APIs", {"runtime_id": extension.id})
    driver.save_screenshot(str(OUTPUT / "firefox-popup.png"))
    atlas = driver.execute_async_script(
        "const done=arguments[arguments.length-1];const image=new Image();"
        "image.onload=()=>done({width:image.naturalWidth,height:image.naturalHeight});"
        "image.onerror=()=>done({error:true});image.src=browser.runtime.getURL('assets/chat-avatars.png');"
    )
    assert atlas == {"width": 1254, "height": 1254}
    passed("bundled avatar atlas decodes from the installed extension", atlas)

    # A fresh install defaults to dark. Select a different value first so a
    # native change event really occurs and exercises the storage writer.
    Select(driver.find_element(By.ID, "colorScheme")).select_by_value("light")
    wait_setting("colorScheme", "light")
    Select(driver.find_element(By.ID, "colorScheme")).select_by_value("dark")
    wait_setting("colorScheme", "dark")
    replace_input("contactName", "Demo <script>")
    wait_setting("contactName", "Demo <script>")
    driver.refresh()
    wait.until(lambda _driver: driver.find_element(By.ID, "contactName").get_attribute("value") == "Demo <script>")
    passed("real local storage writes survive popup reload")

    tab(page_tab)
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-theme")') == "dark")
    assert not driver.find_elements(By.ID, "density")
    assert driver.find_element(By.CSS_SELECTOR, ".cv-contact-name").text == "Demo <script>"
    assert evaluate('return document.querySelector(".cv-contact-name script")') is None
    passed("storage changes reach existing content tab and user label remains text")
    driver.save_screenshot(str(OUTPUT / "firefox-classic-dark.png"))

    assert driver.title == "WhatsApp"
    assert evaluate('return document.querySelector("link[rel=icon]").href').endswith("/assets/whatsapp-tab.webp")
    native_title = "Native conversation after navigation"
    native_icon = "/next-native-icon.png"
    evaluate("document.title=arguments[0];document.querySelector('link[rel=icon]').setAttribute('href',arguments[1]);", native_title, native_icon)
    wait.until(lambda _driver: driver.title == "WhatsApp")
    passed("WhatsApp title and phone icon apply automatically and track native updates")

    tab(popup_tab)
    driver.find_element(By.CSS_SELECTOR, 'label[for="enabled"]').click()
    wait_setting("enabled", False)
    tab(page_tab)
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-active")') is None)
    assert driver.title == native_title
    assert evaluate('return document.querySelector("link[rel=icon]").getAttribute("href")') == native_icon
    assert evaluate("return document.querySelectorAll('[data-cv-owned]').length") == 0
    assert evaluate("return window.fixture.editor === document.querySelector('#prompt-textarea')")
    assert driver.find_element(By.ID, "prompt-textarea").text == "A synthetic draft to preserve"
    passed("disable fully restores title/icon/theme and preserves native draft/editor")

    tab(popup_tab)
    driver.find_element(By.ID, "reset").click()
    wait_setting("enabled", True)
    tab(page_tab)
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-active")') == "true")
    driver.find_element(By.CSS_SELECTOR, '[data-testid="send-button"]').click()
    assert evaluate("return window.fixture.sends") == 1
    assert evaluate("return window.fixture.lastMessage") == "A synthetic draft to preserve"
    passed("reset re-enables theme and native synthetic submit fires exactly once")

    evaluate("const a=document.createElement('article');a.setAttribute('data-testid','conversation-turn-5');const m=document.createElement('div');m.setAttribute('data-message-author-role','assistant');m.textContent='Synthetic streamed response';a.append(m);document.querySelector('#transcript').append(a);")
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-cv-message]').length") == 5)
    evaluate("document.querySelector('[data-testid=conversation-turn-5] [data-message-author-role]').append(' with more tokens');")
    assert evaluate("return document.querySelectorAll('.cv-chat-header').length") == 1
    assert "more tokens" in driver.find_element(By.CSS_SELECTOR, '[data-testid="conversation-turn-5"]').text
    passed("new message decoration and synthetic streaming preserve a single header")

    evaluate("""
      const user=document.querySelector('[data-message-author-role=user]');
      const [assistant,ambiguous]=document.querySelectorAll('[data-message-author-role=assistant]');
      user.setAttribute('data-chatgpt-search-message-ids','fixture-shared-assistant fixture-shared-user');
      assistant.setAttribute('data-chatgpt-search-message-ids','fixture-shared-user fixture-shared-assistant');
      ambiguous.setAttribute('data-chatgpt-search-message-ids','fixture-shared-assistant fixture-shared-other');
      const script=document.createElement('script');script.type='application/json';
      script.textContent=JSON.stringify({mapping:{
        user:{message:{id:'fixture-shared-user',author:{role:'user'},create_time:'2026-12-07T12:00:00.000Z'}},
        assistant:{message:{id:'fixture-shared-assistant',author:{role:'assistant'},create_time:'2026-12-07T12:05:00.000Z'}},
        other:{message:{id:'fixture-shared-other',author:{role:'assistant'},create_time:'2026-12-07T12:15:00.000Z'}}
      }});
      document.head.append(script);
    """)
    wait.until(lambda _driver: evaluate("return document.querySelector('[data-testid=conversation-turn-1] .cv-message-time')?.dateTime") == "2026-12-07T12:00:00.000Z")
    wait.until(lambda _driver: evaluate("return document.querySelector('[data-testid=conversation-turn-2] .cv-message-time')?.dateTime") == "2026-12-07T12:05:00.000Z")
    assert evaluate("const t=document.querySelector('[data-testid=conversation-turn-4] .cv-message-time');return !!t&&t.hidden&&!t.hasAttribute('datetime')")
    passed("shared native message IDs retain distinct user and assistant times while ambiguous records stay undated")

    driver.get("https://chatgpt.com/?fixture=work")
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-active")') == "true")
    assert evaluate("return window.fixture.editor === document.querySelector('[data-composer-markdown]')")
    assert evaluate("return document.querySelectorAll('.cv-chat-header').length") == 1
    geometry = evaluate("const e=document.querySelector('[data-cv-editor]').getBoundingClientRect();const f=document.querySelector('[data-cv-composer]').getBoundingClientRect();return {editorBottom:e.bottom,composerBottom:f.bottom,composerHeight:f.height,viewportHeight:innerHeight}")
    assert geometry["composerBottom"] >= geometry["viewportHeight"] - 40
    assert geometry["composerBottom"] <= geometry["viewportHeight"]
    assert geometry["composerHeight"] <= 100
    passed("work home fixture keeps the native composer docked at the bottom", geometry)
    driver.find_element(By.CSS_SELECTOR, '.cv-filter[data-cv-category="project"]').click()
    assert driver.find_element(By.CSS_SELECTOR, '[data-cv-row-kind="project"]').is_displayed()
    assert not driver.find_element(By.CSS_SELECTOR, '[data-cv-row-kind="chat"]').is_displayed()
    driver.find_element(By.CSS_SELECTOR, '.cv-filter[data-cv-category="all"]').click()
    driver.find_element(By.CSS_SELECTOR, '.cv-sidebar-tools .cv-menu-toggle').click()
    driver.find_element(By.CSS_SELECTOR, '.cv-sidebar-tools .cv-native-toggle').click()
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-controls")') == "true")
    assert driver.find_element(By.CSS_SELECTOR, '[data-composer-model-picker]').is_displayed()
    driver.find_element(By.CSS_SELECTOR, '.cv-sidebar-tools .cv-menu-toggle').click()
    driver.find_element(By.CSS_SELECTOR, '.cv-sidebar-tools .cv-native-toggle').click()
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-controls")') == "false")
    passed("category filters and options menu use the native rows and controls")
    driver.save_screenshot(str(OUTPUT / "firefox-work-home.png"))

    driver.get("https://chatgpt.com/?fixture=thread")
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-cv-message]').length") == 4)
    assert evaluate("return window.fixture.editor === document.querySelector('[data-composer-markdown]')")
    assert evaluate("return document.querySelectorAll('[data-cv-message=user]').length") == 2
    assert evaluate("return document.querySelectorAll('[data-cv-message=assistant]').length") == 2
    assert evaluate("return document.querySelectorAll('h4[data-cv-message]').length") == 0
    widths = evaluate("const a=document.querySelector('[data-cv-sidebar-panel]').getBoundingClientRect();const b=document.querySelector('#app-shell-sidebar').getBoundingClientRect();const c=document.querySelector('[data-cv-composer]').getBoundingClientRect();const m=document.querySelector('[data-cv-main]').getBoundingClientRect();return {panel:a.width,inner:b.width,composer:c.width,main:m.width}")
    assert abs(widths["panel"] - widths["inner"]) <= 2
    assert widths["composer"] > widths["main"] * 0.9
    assert driver.title == "WhatsApp"
    passed("current Work thread has real message bubbles, full sidebar and aligned native composer", widths)
    metadata = evaluate("const photos=[...document.querySelectorAll('.cv-row-avatar .cv-photo')];const times=[...document.querySelectorAll('.cv-message-time')];return {photos:photos.length,rows:document.querySelectorAll('[data-cv-chat-row]').length,times:times.length,native:times.filter(n=>n.dataset.cvTimeSource==='native').length,unknown:times.filter(n=>n.hidden&&!n.hasAttribute('datetime')).length,local:photos.every(n=>getComputedStyle(n).backgroundImage.includes('/assets/chat-avatars.png'))}")
    assert metadata["photos"] == metadata["rows"] and metadata["photos"] > 0
    assert metadata["times"] == 4 and metadata["native"] == 1 and metadata["unknown"] == 3
    assert metadata["local"]
    passed("unique chat pictures and only original times decorate the live DOM", metadata)

    evaluate("""
      const script=document.createElement('script'); script.type='application/json';
      script.textContent=JSON.stringify({conversations:[{id:'fixture-beta',title:'Original metadata sample',create_time:'2026-12-05T10:00:00Z',update_time:'2026-12-06T11:00:00Z',mapping:null}],messages:[{id:'fixture-assistant-2',author:{role:'assistant'},create_time:'2026-12-06T11:01:00Z'}]});
      document.head.append(script);
    """)
    wait.until(lambda _driver: evaluate("return document.querySelector('[data-sidebar-archive-chatgpt-id=fixture-beta] .cv-row-time')?.dateTime") == "2026-12-06T11:00:00.000Z")
    wait.until(lambda _driver: evaluate("return document.querySelector('[data-chatgpt-search-unit-key=fixture-assistant-2] .cv-message-time')?.dateTime") == "2026-12-06T11:01:00.000Z")
    passed("embedded original timestamps match exact conversation and message identities")

    evaluate("""
      const a=document.querySelector('[data-chatgpt-search-unit-key="fixture-assistant-1"][data-chatgpt-assistant-response]');
      a.__reactProps$synthetic={message:{id:'fixture-assistant-1',author:{role:'assistant'},create_time:'2026-12-06T18:05:00.000Z'}};
      a.querySelector('p').firstChild.appendData(' Synthetic stream update.');
      const u=document.querySelector('[data-accepted-prompt-id="fixture-prompt-2"] [data-user-message-bubble]');
      u.__reactFiber$synthetic={tag:5,stateNode:u,memoizedProps:{children:'Synthetic'},return:{tag:0,memoizedProps:{acceptedPrompt:{id:'fixture-prompt-2',createdAt:'2026-12-06T18:06:00.000Z'}},return:{tag:5,stateNode:u.closest('[data-virtualized-turn]'),memoizedProps:{}}}};
      document.createTreeWalker(u,NodeFilter.SHOW_TEXT).nextNode().appendData(' Synthetic update.');
    """)
    wait.until(lambda _driver: evaluate("return document.querySelector('[data-chatgpt-search-unit-key=fixture-assistant-1] .cv-message-time')?.dateTime") == "2026-12-06T18:05:00.000Z")
    wait.until(lambda _driver: evaluate("return document.querySelector('[data-accepted-prompt-id=fixture-prompt-2] .cv-message-time')?.dateTime") == "2026-12-06T18:06:00.000Z")
    passed("isolated extension reads exact original message times from page-owned React props and scoped Fiber data")

    evaluate("""
      const row=document.querySelector('[data-sidebar-archive-chatgpt-id=fixture-alpha]');
      const status=document.createElement('span');status.id='fixture-processing';status.setAttribute('role','status');status.setAttribute('aria-label','Processando');
      row.append(status);
    """)
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-sidebar-archive-chatgpt-id=fixture-alpha] .cv-typing').length") == 1)
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('.cv-contact .cv-typing').length") == 1)
    assert evaluate("return [...document.querySelectorAll('.cv-typing')].every(n=>getComputedStyle(n).fontWeight==='600'&&getComputedStyle(n).animationName==='none'&&![...n.querySelectorAll('.cv-typing-dots')].some(d=>d.getClientRects().length))")
    assert not driver.find_element(By.ID, 'fixture-processing').is_displayed()
    evaluate("document.getElementById('fixture-processing').remove()")
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('.cv-typing').length") == 0)
    assert evaluate("return document.querySelectorAll('.cv-project-avatar > .cv-photo').length") >= 1
    assert evaluate("return document.querySelectorAll('.cv-project-avatar > .cv-project-badge [data-cv-icon=group]').length") >= 1
    wordmark = evaluate("const r=document.querySelector('.cv-wordmark').getBoundingClientRect();return {width:r.width,height:r.height}")
    assert abs(wordmark['width'] - 104) <= 1 and abs(wordmark['height'] - 28) <= 1
    passed("native processing drives static semibold typing text and project layers preserve wordmark geometry")

    evaluate("""
      const row=document.querySelector('[data-sidebar-archive-chatgpt-id=fixture-beta]');
      row.setAttribute('data-unread-count','3');
      const clock=document.createElement('span');clock.id='fixture-native-clock';clock.setAttribute('role','img');clock.setAttribute('aria-label','Tarefa agendada na nuvem');row.append(clock);
      const pin=document.createElement('button');pin.type='button';pin.id='fixture-native-pin';pin.setAttribute('aria-label','Fixar chat');row.append(pin);
      const preview=document.querySelector('[data-sidebar-archive-chatgpt-id=fixture-gamma]');preview.setAttribute('data-last-message-role','user');
      const subtitle=document.createElement('span');subtitle.setAttribute('data-sidebar-item-description','');subtitle.textContent='A synthetic sent note';preview.append(subtitle);
    """)
    wait.until(lambda _driver: evaluate("return document.querySelector('[data-sidebar-archive-chatgpt-id=fixture-beta] .cv-unread-badge')?.textContent") == "3")
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-sidebar-archive-chatgpt-id=fixture-beta] .cv-avatar-clock').length") == 1)
    assert not driver.find_element(By.ID, 'fixture-native-clock').is_displayed()
    assert not driver.find_element(By.ID, 'fixture-native-pin').is_displayed()
    assert driver.find_element(By.CSS_SELECTOR, '[data-sidebar-archive-chatgpt-id=fixture-gamma] .cv-preview-checks').is_displayed()
    evaluate("document.querySelector('[data-sidebar-archive-chatgpt-id=fixture-beta]').setAttribute('data-unread-count','0')")
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-sidebar-archive-chatgpt-id=fixture-beta] .cv-unread-badge').length") == 0)
    passed("native unread counts, scheduled avatar clocks, preview checks and hidden pins follow original state")

    evaluate("""
      const user=document.querySelector('[data-user-message-bubble]');
      const bar=document.createElement('div');bar.setAttribute('data-message-actions','');
      const button=document.createElement('button');button.type='button';button.setAttribute('aria-label','Copy synthetic user prompt');button.textContent='Copy prompt';bar.append(button);user.after(bar);
      window.fixture.userCopies=0;button.addEventListener('click',()=>window.fixture.userCopies++);
    """)
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-user-message-bubble] > .cv-message-menu-button').length") == 1)
    # Focus reveals the native-message trigger; the pointer then clicks the
    # actual extension control instead of dispatching a synthetic click.
    evaluate("document.querySelector('[data-user-message-bubble] > .cv-message-menu-button').focus()")
    driver.find_element(By.CSS_SELECTOR, '[data-user-message-bubble] > .cv-message-menu-button').click()
    assert evaluate("return document.querySelectorAll('body > .cv-message-menu [role=menuitem]').length") == 1
    driver.find_element(By.CSS_SELECTOR, 'body > .cv-message-menu [aria-label="Copy synthetic user prompt"]').click()
    assert evaluate("return window.fixture.userCopies") == 1
    assert evaluate("return window.fixture.copies") == 0
    evaluate("document.querySelector('[data-chatgpt-assistant-response] > .cv-message-menu-button').focus()")
    driver.find_element(By.CSS_SELECTOR, '[data-chatgpt-assistant-response] > .cv-message-menu-button').click()
    driver.find_element(By.CSS_SELECTOR, 'body > .cv-message-menu [aria-label="Copiar resposta"]').click()
    assert evaluate("return window.fixture.copies") == 1
    assert evaluate("return window.fixture.userCopies") == 1
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-cv-action-host],[data-cv-action-anchor]').length") == 0)
    passed("per-message chevrons invoke distinct original user and assistant copy handlers")

    evaluate("""
      const button=document.querySelector('[data-composer-navigation-target=reasoning]');
      window.fixture.nativeModelClicks=0;
      button.addEventListener('click',()=>{window.fixture.nativeModelClicks++;const r=button.getBoundingClientRect();window.fixture.modelAnchor={x:r.x,y:r.y,width:r.width,height:r.height};});
    """)
    driver.find_element(By.CSS_SELECTOR, '.cv-chat-header .cv-menu-toggle').click()
    driver.find_element(By.XPATH, '//div[contains(@class,"cv-chat-header")]//button[@role="menuitem" and @aria-label="Selecionar modelo do ChatGPT"]').click()
    assert evaluate("return window.fixture.nativeModelClicks") == 1
    assert evaluate("return window.fixture.modelAnchor.width") > 100
    assert evaluate('return document.documentElement.getAttribute("data-cv-controls")') == "false"
    driver.find_element(By.CSS_SELECTOR, '[data-cv-editor]').click()
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-cv-action-host],[data-cv-action-anchor]').length") == 0)
    passed("chat menu reaches the hidden native model control without enabling original controls")

    evaluate("const e=window.fixture.editor;e.textContent='First line\\nSecond line\\nThird line\\nFourth line';e.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));")
    multiline = evaluate("const f=document.querySelector('[data-cv-composer]').getBoundingClientRect();const controls=[...document.querySelectorAll('[data-cv-composer] [data-cv-icon-control],.cv-emoji-button')].map(n=>{const r=n.getBoundingClientRect();return {height:r.height,width:r.width,bottom:r.bottom}});return {height:f.height,bottom:f.bottom,controls}")
    assert multiline["height"] > 75
    assert all(abs(item["bottom"] - multiline["bottom"] + 6) <= 2 and abs(item["width"] - 40) <= 1 for item in multiline["controls"])
    passed("multiline composer retains 40px controls aligned to the bottom", multiline)

    editor = driver.find_element(By.CSS_SELECTOR, '[data-composer-markdown]')
    editor.click()
    editor.send_keys(Keys.CONTROL, "a", Keys.NULL)
    editor.send_keys("Hello world")
    evaluate("const e=window.fixture.editor;const t=document.createTreeWalker(e,NodeFilter.SHOW_TEXT).nextNode();const r=document.createRange();r.setStart(t,6);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);")
    driver.find_element(By.CSS_SELECTOR, '.cv-emoji-button').click()
    driver.find_element(By.CSS_SELECTOR, '[data-cv-emoji="😀"]').click()
    assert editor.text == "Hello 😀world"
    assert evaluate("return window.fixture.sends") == 0
    editor.send_keys(Keys.CONTROL, "z", Keys.NULL)
    assert editor.text == "Hello world"
    passed("clicking a non-first emoji preserves the native caret, undo history and unsent draft")

    evaluate("""
      const old=window.fixture.editor;const replacement=document.createElement('div');replacement.className=old.className;
      replacement.setAttribute('data-composer-markdown','');replacement.contentEditable='true';replacement.setAttribute('role','textbox');replacement.setAttribute('aria-label','Remounted message');replacement.textContent='Hello world';
      window.fixture.previousEditor=old;window.fixture.previousEmoji=document.querySelector('.cv-emoji-button');old.replaceWith(replacement);window.fixture.editor=replacement;
    """)
    wait.until(lambda _driver: evaluate("return window.fixture.editor===document.querySelector('[data-cv-editor]')&&!window.fixture.previousEmoji.isConnected"))
    assert evaluate("return document.querySelectorAll('.cv-emoji-button').length") == 1
    editor=driver.find_element(By.CSS_SELECTOR,'[data-cv-editor]');editor.click()
    evaluate("const r=document.createRange();r.setStart(window.fixture.editor.firstChild,6);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)")
    driver.find_element(By.CSS_SELECTOR,'.cv-emoji-button').click()
    driver.find_element(By.CSS_SELECTOR,'[data-cv-emoji="❤️"]').click()
    assert editor.text == "Hello ❤️world"
    assert evaluate("return window.fixture.previousEditor.textContent") == "Hello world"
    editor.send_keys(Keys.CONTROL,'z',Keys.NULL)
    assert editor.text == "Hello world"
    assert evaluate("return window.fixture.sends") == 0
    passed("emoji actions reconnect to a remounted editor inside the same native form")

    stream = driver.find_element(By.ID, "fixture-live-activity")
    assert stream.get_attribute("data-cv-stream") == "true"
    assert evaluate("return getComputedStyle(window.fixture.activity).backgroundColor") == "rgb(36, 38, 38)"
    evaluate("window.fixture.activityText.appendData(' More progress remains inside the same bubble.');window.fixture.activity.querySelector('.fixture-native-tool').click();")
    assert evaluate("return window.fixture.activityClicks") == 1
    assert evaluate("return getComputedStyle(window.fixture.activity).backgroundColor") == "rgb(36, 38, 38)"
    passed("live Work progress keeps an opaque background and its native tool action")
    driver.save_screenshot(str(OUTPUT / "firefox-work-thread.png"))

    driver.set_window_size(390, 844)
    wait.until(lambda _driver: evaluate("return window.innerWidth") < 769)
    # Headless Firefox can enforce a minimum outer window width. Record and
    # assert the actual viewport rather than claiming the requested width.
    narrow_viewport = evaluate("return {width: innerWidth, height: innerHeight}")
    driver.find_element(By.CSS_SELECTOR, ".cv-sidebar-toggle").click()
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-sidebar-open")') == "true")
    assert evaluate("return document.querySelector('main').hasAttribute('inert')")
    driver.find_element(By.CSS_SELECTOR, ".cv-sidebar-close").click()
    wait.until(lambda _driver: not evaluate("return document.querySelector('main').hasAttribute('inert')"))
    passed("narrow viewport sidebar opens and releases native main", narrow_viewport)
    driver.save_screenshot(str(OUTPUT / "firefox-work-narrow.png"))

    driver.set_window_size(1440, 1000)
    driver.get("https://chatgpt.com/?fixture=work")
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-active")') == "true")
    during_gap = driver.execute_async_script("""
      const done=arguments[arguments.length-1];
      const pending=document.createElement('div');pending.setAttribute('role','status');pending.textContent='Loading the next native conversation';
      document.querySelector('main').replaceChildren(pending);
      setTimeout(()=>done({active:document.documentElement.getAttribute('data-cv-active'),theme:document.documentElement.getAttribute('data-cv-theme')}),300);
    """)
    assert during_gap == {"active": "true", "theme": "dark"}
    evaluate("""
      const form=document.createElement('form');form.setAttribute('data-chatgpt-composer','');
      const editor=document.createElement('div');editor.setAttribute('data-composer-markdown','');editor.contentEditable='false';editor.setAttribute('role','textbox');editor.textContent='Native remount draft';
      form.append(editor);document.querySelector('main').replaceChildren(form);
      window.__lifecycle={editor,form,sends:0};form.addEventListener('submit',event=>{event.preventDefault();window.__lifecycle.sends++;});
    """)
    wait.until(lambda _driver: evaluate("return window.__lifecycle.form.hasAttribute('data-cv-composer')"))
    evaluate("window.__lifecycle.editor.contentEditable='true'")
    wait.until(lambda _driver: evaluate("return window.__lifecycle.editor.hasAttribute('data-cv-editor')"))
    assert evaluate("return window.__lifecycle.editor===document.querySelector('[data-cv-editor]')&&window.__lifecycle.editor.textContent==='Native remount draft'")
    evaluate("window.__lifecycle.form.requestSubmit()")
    assert evaluate("return window.__lifecycle.sends") == 1
    passed("recognized shell survives a native remount and attribute-only editor readiness")

    evaluate("""
      const parsed=new DOMParser().parseFromString(arguments[0],'text/html');
      for(const script of parsed.querySelectorAll('script'))script.remove();
      const body=document.importNode(parsed.body,true);const editor=body.querySelector('[data-composer-markdown]');
      window.__replacement={body,editor};document.body.replaceWith(body);
    """, work)
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-cv-main]').length") == 1)
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('.cv-chat-header').length") == 1)
    for selector in (".cv-chat-header", ".cv-sidebar-tools", ".cv-backdrop"):
        evaluate("document.querySelector(arguments[0]).remove()", selector)
        wait.until(lambda _driver, current=selector: evaluate("return document.querySelectorAll(arguments[0]).length", current) == 1)
    evaluate("for(const name of ['data-cv-active','data-cv-theme','data-cv-controls'])document.documentElement.removeAttribute(name)")
    wait.until(lambda _driver: evaluate("return document.documentElement.getAttribute('data-cv-active')==='true'&&document.documentElement.getAttribute('data-cv-theme')==='dark'&&document.documentElement.getAttribute('data-cv-controls')==='false'"))
    evaluate("const message=document.createElement('div');message.id='fixture-after-body-replacement';message.setAttribute('data-message-author-role','assistant');message.textContent='Native update after replacing body';document.querySelector('main').append(message)")
    wait.until(lambda _driver: evaluate("return document.getElementById('fixture-after-body-replacement').getAttribute('data-cv-message')") == "assistant")
    assert evaluate("return window.__replacement.body===document.body&&window.__replacement.editor===document.querySelector('[data-cv-editor]')")
    passed("replacement body stays observed and removed theme chrome and root markers repair themselves")

    tab(popup_tab)
    driver.find_element(By.CSS_SELECTOR, 'label[for="enabled"]').click()
    wait_setting("enabled", False)
    tab(page_tab)
    wait.until(lambda _driver: evaluate("return document.querySelectorAll('[data-cv-owned]').length") == 0)
    disabled_after_mutation = driver.execute_async_script("""
      const done=arguments[arguments.length-1];document.body.append(document.createElement('div'));
      window.__replacement.editor.setAttribute('data-testid','changed-after-disable');
      setTimeout(()=>done({active:document.documentElement.getAttribute('data-cv-active'),owned:document.querySelectorAll('[data-cv-owned]').length}),300);
    """)
    assert disabled_after_mutation == {"active": None, "owned": 0}
    tab(popup_tab)
    driver.find_element(By.CSS_SELECTOR, 'label[for="enabled"]').click()
    wait_setting("enabled", True)
    tab(page_tab)
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-active")') == "true")
    evaluate("history.replaceState({},'', '/auth/login');window.dispatchEvent(new PopStateEvent('popstate'))")
    wait.until(lambda _driver: evaluate('return document.documentElement.getAttribute("data-cv-active")') is None)
    assert evaluate("return document.querySelectorAll('[data-cv-owned]').length") == 0
    passed("explicit disable and an SPA authentication route override automatic theme repair")

    driver.get("https://chatgpt.com/auth/login")
    assert evaluate('return document.documentElement.getAttribute("data-cv-active")') is None
    assert evaluate("return document.querySelectorAll('[data-cv-owned]').length") == 0
    passed("manifest excludes auth route even with a recognized synthetic DOM")

    report["passed"] = True
except Exception as error:
    report["passed"] = False
    report["failure"] = {"type": type(error).__name__, "message": str(error)}
    try:
        driver.save_screenshot(str(OUTPUT / "failure.png"))
    except Exception:
        pass
    raise
finally:
    report["intercepted_requests"] = served
    report["blocked_unexpected_requests"] = blocked
    (OUTPUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    driver.quit()
