"""Sign-in and sign-up pages (/login, /register): behaviour, desktop and phone.

  /usr/bin/python3 scripts/v2-signup-live-check.py            # the API is faked: no email, no database
  /usr/bin/python3 scripts/v2-signup-live-check.py --real     # also signs the dev account in through the real API
                                                              # (dev server on a LOCAL database, DEV_LOGIN_* set)
"""
import os
import sys
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

APP = os.environ.get('APP_BASE_URL', 'http://localhost:3000').rstrip('/')
EMAIL = 'signup-fixture@gmail.com'
QUESTION = 'Compare INFY volume over the last seven sessions'
GOOD = '651849'
TOKEN, ATTEMPT, QUEUED = 'slash_kite.token', 'slash-home:signup-attempt', 'slash-home:queued-question'
PHONE = {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True}
n = 0


def ok(label, condition=True, detail=''):
    global n
    n += 1
    print(f"{'✓' if condition else '✗'} {n}. {label} {detail}", flush=True)
    assert condition, label


class Session:
    """One browser context with a scripted auth API."""

    def __init__(self, browser, existing=False, new=True, **context):
        self.existing, self.new = existing, new
        self.send_status, self.verify_status = 200, None
        self.calls, self.errors = [], []
        self.context = browser.new_context(reduced_motion='reduce', **context)
        self.context.route(f'{APP}/api/**', self.api)
        self.page = self.context.new_page()
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)

    def api(self, route):
        path = urlparse(route.request.url).path
        if path == '/api/auth/request-otp':
            self.calls.append(('send', route.request.post_data_json))
            if self.send_status != 200:
                route.fulfill(status=self.send_status, json={'error': 'Too many codes were requested for this address — try again in an hour.'})
            else:
                route.fulfill(json={'ok': True, 'existingAccount': self.existing})
        elif path == '/api/auth/verify-otp':
            body = route.request.post_data_json
            self.calls.append(('verify', body))
            if self.verify_status:
                route.fulfill(status=self.verify_status, json={'error': 'Verification is unavailable.'})
            elif body['code'] == GOOD:
                route.fulfill(json={'token': 'fixture', 'user': {'id': 'fixture', 'email': body['email']}, 'isNewAccount': self.new})
            else:
                route.fulfill(status=401, json={'error': 'Invalid or expired code.'})
        elif path == '/api/broker':
            route.fulfill(json={'status': 'not_connected'})
        elif path == '/api/threads':
            route.fulfill(json={'threads': []})
        else:
            route.fulfill(status=404, json={})

    def start(self, url, email=EMAIL):
        self.page.goto(APP + url)
        self.page.get_by_role('textbox', name='Email address').fill(email)
        self.page.get_by_role('button', name='Send code').click()
        expect(self.page.locator('#codes')).to_be_visible()

    def paste(self, code):
        self.page.locator('.codes input').first.evaluate(
            """(input, code) => {
                const data = new DataTransfer(); data.setData('text/plain', code);
                input.dispatchEvent(new ClipboardEvent('paste', {clipboardData: data, bubbles: true, cancelable: true}));
            }""", code)

    def get(self, store, key):
        return self.page.evaluate(f"{store}Storage.getItem('{key}')")

    def close(self):
        assert not self.errors, self.errors
        self.context.close()


def title(s):
    return s.page.locator('#form h1')


def run(browser):
    s = Session(browser)
    for path, want in (('/', '/login'), ('/?auth=signin', '/login'), ('/?auth=signup', '/register'), ('/?returnTo=%2Fchat%3Fthread%3D1', '/login?returnTo=%2Fchat%3Fthread%3D1'), ('/chat', '/login?returnTo=%2Fchat')):
        s.page.goto(APP + path)
        s.page.wait_for_url(APP + want)
        expect(title(s)).to_have_text('Sign up' if 'register' in want else 'Sign in')
        ok(f'signed out, {path} opens {want}')
    s.page.goto(f'{APP}/login?returnTo=%2Fchat%3Fthread%3D1')
    s.page.locator('.toplink a').click()
    s.page.wait_for_url('**/register?*')
    ok('the Sign in / Sign up link keeps the deep link', parse_qs(urlparse(s.page.url).query) == {'returnTo': ['/chat?thread=1']})
    ok('Terms and Privacy go to the real pages', [a.get_attribute('href') for a in s.page.locator('.fineprint a').all()] == ['/terms', '/privacy'])
    ok('the page is white', s.page.evaluate('getComputedStyle(document.body).backgroundColor') == 'rgb(255, 255, 255)')
    s.close()

    # A new account, with every bump on the way.
    s = Session(browser)
    s.page.goto(f'{APP}/register')
    box = s.page.get_by_role('textbox', name='Email address')
    box.fill('you@')
    box.press('Enter')
    expect(s.page.locator('#email-error')).to_be_visible()
    ok('a malformed email is caught before anything is sent', not s.calls)
    s.send_status = 429
    box.fill(EMAIL)
    box.press('Enter')
    expect(s.page.get_by_role('button', name='Try again')).to_be_visible()
    expect(s.page.locator('.err-line:visible')).to_contain_text('try again in an hour')
    ok('a refused send shows the server\'s reason')
    s.send_status = 200
    s.page.get_by_role('button', name='Try again').click()
    expect(title(s)).to_have_text('Check your email')
    ok('Gmail address gets the Open Gmail button', s.page.locator('#openmail').get_attribute('href') == 'https://mail.google.com/')
    saved = s.page.evaluate(f"Object.keys(JSON.parse(sessionStorage.getItem('{ATTEMPT}'))).sort()")
    ok('a refresh is remembered without any code in it', saved == ['email', 'pendingQ', 'sentAt', 'signin'])
    s.page.reload()
    expect(s.page.get_by_text('The last one still works.')).to_be_visible()
    ok('refresh returns to the code step')
    s.paste('417302')
    expect(s.page.locator('#code-err')).to_contain_text('didn’t match')
    ok('a wrong code clears the boxes', s.page.locator('.codes input').evaluate_all("els => els.every(e => e.value === '' && !e.readOnly)"))
    s.verify_status = 503
    s.paste(GOOD)
    expect(s.page.locator('#code-err')).to_have_text('Verification is unavailable.')
    ok('a server problem is not reported as a wrong code', title(s).inner_text() == 'Check your email')
    s.verify_status = None
    before = len(s.calls)
    s.page.locator('.codes input').first.evaluate("(el, v) => { el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }", GOOD)
    expect(title(s)).to_have_text('You’re in')
    ok('phone autofill into the first box signs in, once', len(s.calls) == before + 1 and s.calls[-1] == ('verify', {'email': EMAIL, 'code': GOOD}))
    expect(s.page.locator('.okline')).to_contain_text('quick tour')
    ok('session stored, attempt cleared', s.get('local', TOKEN) == 'fixture' and s.get('session', ATTEMPT) is None)
    s.page.wait_for_url(f'{APP}/chat', timeout=8000)
    ok('moves on to /chat by itself')
    for path in ('/', '/login', '/register?auth=signup'):
        s.page.goto(APP + path)
        s.page.wait_for_url(f'{APP}/chat')
    ok('signed in, every entry page goes straight to /chat')
    s.context.close()

    # An existing account that started on sign-up, with a question; typed one digit at a time.
    s = Session(browser, existing=True, new=False)
    s.start('/?auth=signup&q=' + QUESTION.replace(' ', '%20'))
    expect(title(s)).to_have_text('Welcome back')
    expect(s.page.locator('.notice')).to_have_text('You already have an account.')
    expect(s.page.locator('.qdock .qt')).to_have_text(QUESTION)
    ok('existing email on sign-up becomes a sign-in; the question shows with no made-up price', s.page.locator('.qtick').count() == 0)
    s.page.locator('.codes input').first.click()
    s.page.keyboard.type(GOOD, delay=20)
    expect(s.page.locator('.okline')).to_contain_text('Your question is ready in chat')
    s.page.wait_for_url(f'{APP}/chat', timeout=8000)
    expect(s.page.locator('#form0 .in')).to_have_value(QUESTION, timeout=15000)
    ok('typed digits sign in; the question waits in the chat box, unsent', s.page.locator('.msg.u').count() == 0)
    s.context.close()

    # The timers: resend after 30 s, expiry after 10 min, then a different email.
    s = Session(browser, existing=True, new=False)
    s.page.clock.install()
    s.page.goto(f'{APP}/login?returnTo=%2Fchat%3Fthread%3D1')
    s.page.clock.run_for(200)
    s.page.get_by_role('textbox', name='Email address').fill('someone@work.example')
    s.page.get_by_role('button', name='Send code').click()
    expect(title(s)).to_have_text('Welcome back')
    ok('sign-in shows no "already have an account" and no mail button for other providers', s.page.locator('.notice').count() + s.page.locator('#openmail').count() == 0)
    expect(s.page.locator('#rs')).to_be_disabled()
    s.page.clock.run_for(31_000)
    s.page.get_by_role('button', name='resend code').click()
    expect(s.page.locator('.status')).to_contain_text('A new code was sent')
    ok('resend works after 30 seconds and starts the wait again', s.page.locator('#rs').is_disabled() and [c[0] for c in s.calls] == ['send', 'send'])
    s.page.clock.run_for(601_000)
    expect(title(s)).to_have_text('Code expired')
    s.send_status = 429
    s.page.get_by_role('button', name='Send a new code').click()
    expect(s.page.locator('.err-line')).to_contain_text('try again in an hour')
    s.send_status = 200
    s.page.get_by_role('button', name='Send a new code').click()
    expect(title(s)).to_have_text('Welcome back')
    ok('the code expires after 10 minutes and a new one can be sent')
    s.page.get_by_role('button', name='use a different email').click()
    expect(title(s)).to_have_text('Sign in')
    ok('a different email goes back to the first step', s.get('session', ATTEMPT) is None and s.page.locator('#em').input_value() == 'someone@work.example')
    s.page.get_by_role('button', name='Send code').click()
    expect(title(s)).to_have_text('Welcome back')
    s.paste(GOOD)
    expect(s.page.locator('.okline')).to_contain_text('Taking you to your chats')
    s.page.clock.run_for(3500)
    s.page.wait_for_url(f'{APP}/chat?thread=1', wait_until='commit')
    ok('sign-in returns to the deep link')
    s.context.close()

    # Phone.
    s = Session(browser, **PHONE)
    s.start('/register?q=Is%20TCS%20up%3F')
    page = s.page
    page.locator('#qchip').click()
    expect(page.locator('#qpop')).to_be_visible()
    page.locator('.logo').click()
    expect(page.locator('#qpop')).to_be_hidden()
    ok('phone: the question chip opens and closes; nothing overflows', page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not page.locator('.side-info').is_visible())
    page.goto(f'{APP}/register')
    s.close()

    # Motion on: the example window plays and nothing throws.
    s = Session(browser)
    s.context.close()
    context = browser.new_context()
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'{APP}/register')
    expect(page.locator('.ex .wans')).to_be_visible(timeout=9000)
    page.locator('.job', has_text='Build').click()
    expect(page.locator('.ex-cap')).to_have_text('Describe a dashboard. Get it built.')
    ok('with motion on, the Ask / Alert / Build window plays', not errors, errors)
    context.close()


def real(browser):
    email, code = os.environ.get('DEV_LOGIN_EMAIL', 'test@slash.markets'), os.environ.get('DEV_LOGIN_CODE', '123456')
    context = browser.new_context()
    page = context.new_page()
    page.goto(APP)
    page.get_by_role('textbox', name='Email address').fill(email)
    page.keyboard.press('Enter')
    expect(page.locator('#codes')).to_be_visible(timeout=15000)
    page.locator('.codes input').first.click()
    page.keyboard.type('000001')
    expect(page.locator('#code-err')).to_contain_text('didn’t match', timeout=15000)
    page.keyboard.type(code)
    expect(page.locator('#form h1')).to_have_text('You’re in', timeout=15000)
    page.wait_for_url(f'{APP}/chat', timeout=10000)
    ok('real API: wrong code refused, right code signs in and lands on /chat', len(page.evaluate(f"localStorage.getItem('{TOKEN}')")) > 40)
    context.close()


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch()
    run(chromium)
    if '--real' in sys.argv:
        real(chromium)
    chromium.close()
print(f'{n} checks passed.')
