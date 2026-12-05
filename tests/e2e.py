"""Two-family-member browser test. Usage: python3 tests/e2e.py BASE_URL SHOT_DIR PGDIR"""
import re, sys, subprocess, time
from playwright.sync_api import sync_playwright, expect

BASE, SHOTS, PGDIR = sys.argv[1:4]
expect.set_options(timeout=12000)
passed = []
def ok(name): passed.append(name); print("PASS", name)
def psql(q): subprocess.run(["psql","-h",PGDIR,"-p","5499","-U","postgres","-d","td","-qc",q], check=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    errors = []
    def person(w=1280, h=860):
        c = b.new_context(viewport={"width": w, "height": h}); pg = c.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e))); return pg
    a, m = person(), person(390, 844)
    stamp = int(time.time())

    a.goto(BASE); a.wait_for_load_state("networkidle"); a.screenshot(path=f"{SHOTS}/landing.png", full_page=True)
    a.get_by_role("button", name="Reject as Aai").click(); expect(a.get_by_text("Nothing gets paid")).to_be_visible(); ok("landing demo")
    m.goto(BASE); m.wait_for_load_state("networkidle"); m.screenshot(path=f"{SHOTS}/landing-mobile.png", full_page=True)

    a.goto(f"{BASE}/app"); expect(a).to_have_url(re.compile("/login")); ok("protected route redirects")
    def register(pg, name, email, path="/register"):
        pg.goto(BASE + path); pg.get_by_label("Your name").fill(name); pg.get_by_label("Email").fill(email)
        pg.get_by_label("Password").fill("correct-horse-9"); pg.get_by_role("button", name="Create account", exact=True).last.click()
        expect(pg.get_by_role("heading", name="Set up your family space")).to_be_visible()
    a.goto(f"{BASE}/register"); a.locator("form button[type=submit]").click(); expect(a.get_by_text("Enter a complete email address.")).to_be_visible(); ok("registration validation")
    register(a, "Asha", f"asha{stamp}@test.dev"); ok("register")
    a.get_by_role("button", name="Create family space").click(); expect(a.get_by_text("at least 2 characters")).to_be_visible()
    a.get_by_label("Family name").fill("The Deshmukh family"); a.get_by_role("button", name="Create family space").click()
    expect(a.get_by_role("heading", name="The Deshmukh family")).to_be_visible(); ok("create family")
    a.get_by_role("link", name="Family", exact=True).click(); code = a.get_by_test_id("invite-code").inner_text()
    assert re.fullmatch(r"[A-Z2-9]{5}-[A-Z2-9]{5}", code), code; a.screenshot(path=f"{SHOTS}/family.png"); ok("invite code")

    register(m, "Meera", f"meera{stamp}@test.dev", f"/register?invite={code}")
    expect(m.get_by_label("Invitation code")).to_have_value(code)
    m.get_by_label("Invitation code").fill("AAAAA-AAAAA"); m.get_by_role("button", name="Join family").click(); expect(m.get_by_text("No family matches")).to_be_visible(); ok("bad code error")
    m.get_by_label("Invitation code").fill(code.lower()); m.get_by_role("button", name="Join family").click()
    expect(m.get_by_role("heading", name="The Deshmukh family")).to_be_visible(); ok("join by code")

    a.get_by_role("link", name="Dashboard").click()
    def send(note):
        a.get_by_role("button", name="Verify Meera").click(); a.get_by_label("What should Meera confirm?").fill(note); a.get_by_role("button", name="Send request").click()
        expect(a.get_by_role("button", name="Withdraw request")).to_be_visible()
    send("Did you just ask me for ₹15,000 from a new number?")
    assert a.get_by_role("button", name="Approve").count() == 0; ok("requester has no approve control")
    expect(m.get_by_text("Asha is asking you to confirm")).to_be_visible(); ok("recipient receives request")
    a.screenshot(path=f"{SHOTS}/dash-requester.png", full_page=True); m.screenshot(path=f"{SHOTS}/dash-recipient-mobile.png", full_page=True)
    m.get_by_role("button", name="Approve", exact=True).click(); m.get_by_role("button", name="Press again to approve").click()
    expect(a.get_by_text("Meera approved your request")).to_be_visible(); ok("approval reaches requester")
    a.screenshot(path=f"{SHOTS}/result.png"); a.get_by_role("button", name="Dismiss").click()

    send("Is that new phone number really yours?")
    m.get_by_role("button", name="Reject", exact=True).click(); expect(a.get_by_text("Meera rejected your request")).to_be_visible(); ok("rejection reaches requester")
    a.get_by_role("button", name="Dismiss").click()

    # expiry: shorten the wait by ageing the row inside the local test database
    send("Was that you who just called me?")
    expect(m.get_by_text("Asha is asking you to confirm")).to_be_visible()
    psql("alter table verification_requests disable trigger guard_request; update verification_requests set created_at=now()-interval '4 minutes 55 seconds', expires_at=now()+interval '5 seconds' where status='pending'; alter table verification_requests enable trigger guard_request;")
    expect(a.get_by_text("Meera did not answer in time")).to_be_visible(timeout=20000)
    expect(m.get_by_role("button", name="Approve", exact=True)).to_have_count(0); ok("expiry")

    a.get_by_role("link", name="History", exact=True).click()
    for t in ["Meera approved Asha’s request","Meera rejected Asha’s request","Asha’s request to Meera expired"]:
        expect(a.get_by_text(t)).to_be_visible()
    a.screenshot(path=f"{SHOTS}/history.png", full_page=True)
    a.get_by_role("button", name="Rejections").click(); expect(a.locator(".timeline li")).to_have_count(1); ok("history and filters")
    a.reload(); expect(a.get_by_role("heading", name="Activity history")).to_be_visible(); expect(a.locator(".timeline li")).to_have_count(6); ok("data persists after reload")

    a.get_by_role("link", name="Message check").click(); a.get_by_role("button", name="Use an example").click(); a.get_by_role("button", name="Check message").click()
    expect(a.get_by_text("Many warning signs")).to_be_visible(); expect(a.get_by_text("heuristic, not proof of fraud")).to_be_visible(); a.screenshot(path=f"{SHOTS}/check.png", full_page=True); ok("message check")

    for path in ["/app", "/app/history", "/app/check", "/app/family", "/check", "/login", "/"]:
        m.goto(BASE + path); m.wait_for_timeout(900)
        over = m.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        assert over <= 0, f"{path} overflows by {over}"
    m.set_viewport_size({"width": 320, "height": 700})
    for path in ["/app", "/", "/app/family"]:
        m.goto(BASE + path); m.wait_for_timeout(900)
        over = m.evaluate("document.documentElement.scrollWidth - window.innerWidth"); assert over <= 0, f"320 {path} overflows by {over}"
    ok("no horizontal scroll on phones")

    a.get_by_role("button", name="Sign out").click(); expect(a.get_by_role("link", name="Sign in")).to_be_visible()
    a.goto(f"{BASE}/app"); expect(a).to_have_url(re.compile("/login")); ok("logout")
    a.get_by_label("Email").fill(f"asha{stamp}@test.dev"); a.get_by_label("Password").fill("wrong-password"); a.locator("form button[type=submit]").click()
    expect(a.get_by_text("do not match an account")).to_be_visible()
    a.get_by_label("Password").fill("correct-horse-9"); a.locator("form button[type=submit]").click(); expect(a.get_by_role("heading", name="The Deshmukh family")).to_be_visible(); ok("login")
    print("page errors:", errors); print(len(passed), "checks passed")
    assert not errors
    b.close()
