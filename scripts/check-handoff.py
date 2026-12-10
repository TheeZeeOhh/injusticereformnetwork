"""Exercise the Vite app with an ephemeral Chromium profile and synthetic data."""
import os
import shutil
import subprocess
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


def main():
    base = os.environ.get("SANCTUARY_TEST_URL", "http://127.0.0.1:5173")
    assert urlparse(base).hostname in {"localhost", "127.0.0.1"}
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path=shutil.which("chromium"), headless=True)
        page = browser.new_page(viewport={"width": 1360, "height": 900})
        page.set_default_timeout(10000)
        page.route("**/*", lambda route: route.continue_() if urlparse(route.request.url).hostname
                   in {"localhost", "127.0.0.1"} else route.abort())
        page.on("dialog", lambda dialog: dialog.accept())
        page.goto(base + "/clients", wait_until="networkidle")
        page.evaluate("""async () => {
          const {useAuthStore} = await import('/src/store/authStore.js');
          const {saveSecureRecord} = await import('/src/utils/storageEngine.js');
          await useAuthStore.getState().loginWithPassphrase('Test navigator', 'Orchid Ferry Under Glass 842!', 'Clinician');
          const key = useAuthStore.getState().vaultAKey;
          await saveSecureRecord(key, 'client_test', {legalName:'Synthetic Case', phone:'555-0101', smsConsent:true}, 'A');
          await saveSecureRecord(key, 'client_directory', [{id:'client_test',name:'Synthetic Case'}], 'A');
        }""")

        def visit(path):
            page.evaluate("""path => {history.pushState({}, '', path); dispatchEvent(new PopStateEvent('popstate'));}""", path)

        visit("/referrals")
        visit("/clients")
        page.get_by_role("row").filter(has_text="Synthetic Case").get_by_role("button").click()
        expect(page.get_by_role("heading", name="Synthetic Case", exact=False).first).to_be_visible()
        page.get_by_label("Chosen contact name").fill("River")
        page.get_by_label("Contact method", exact=True).select_option("Calls only")
        page.get_by_label("Do not leave voicemail").check()
        expect(page.get_by_role("button", name="Send reminder", exact=False)).to_be_disabled()
        with page.expect_event("dialog"):
            page.get_by_role("button", name="Save to vault", exact=False).click()
        visit("/referrals")
        page.get_by_role("button", name="Agency Network").click()
        page.get_by_label("Name", exact=True).fill("Example partner")
        page.get_by_role("button", name="+ Add Agency").click()
        expect(page.get_by_text("Example partner", exact=True)).to_be_visible()
        page.get_by_role("button", name="Referrals", exact=True).click()
        page.get_by_label("Client", exact=True).select_option("client_test")
        page.get_by_label("Destination agency").select_option(label="Example partner")
        page.get_by_label("Purpose shared with partner").fill("Application appointment")
        page.get_by_label("Include contact number").check()
        page.get_by_label("Follow-up date").fill(date.today().isoformat())
        page.get_by_role("button", name="Preview partner copy").click()
        preview = page.locator("dl[aria-label='Partner copy']")
        expect(preview).to_contain_text("Do not leave voicemail")
        expect(preview).not_to_contain_text("River")
        page.get_by_role("button", name="Client approves these fields").click()
        with page.expect_download() as handoff:
            page.get_by_role("button", name="Save approved partner copy").click()
        content = Path(handoff.value.path()).read_text()
        assert "555-0101" in content and all(x not in content for x in ["Synthetic Case", "River", "Test navigator"])
        page.get_by_label("Delivery method").fill("Hand delivered")
        page.get_by_role("button", name="Record sent").click()
        page.get_by_label("Acknowledged by").fill("Partner intake")
        page.get_by_role("button", name="Record accepted").click()
        expect(page.get_by_role("heading", name="Example partner · Accepted")).to_be_visible()
        page.get_by_role("button", name="Due follow-ups").click()
        page.get_by_role("button", name="Synthetic Case").click()
        page.get_by_text("Take-home plan", exact=True).click()
        page.get_by_label("Where I’m going", exact=True).fill("Private destination")
        page.get_by_label("What I’ll bring", exact=True).fill("My ID")
        page.get_by_label("Include where I’m going").check()
        page.get_by_role("button", name="Start discreet copy").click()
        expect(page.get_by_role("button", name="Save printable PDF")).to_be_disabled()
        page.get_by_label("Include what I’ll bring").check()
        with page.expect_download() as plan:
            page.get_by_role("button", name="Save printable PDF").click()
        content = subprocess.check_output(["pdftotext", plan.value.path(), "-"], text=True)
        assert "My ID" in content and "Private destination" not in content and "Synthetic Case" not in content
        # A linked disclosure must stop if its upstream consent changes.
        page.evaluate("""async () => {
          const {useAuthStore} = await import('/src/store/authStore.js');
          const {saveSecureRecord} = await import('/src/utils/storageEngine.js');
          await useAuthStore.getState().unlockVaultB('Amber Harbor Walnut Lantern 905!');
          const key = useAuthStore.getState().vaultBKey;
          const grant = {id:'consent_test', category:'data-sharing', status:'GRANTED',
            clientRef:'client_test', scope:'Example partner intake only', grantedAt:new Date().toISOString()};
          await saveSecureRecord(key, grant.id, grant, 'B');
          await saveSecureRecord(key, 'consent_index', [grant], 'B');
        }""")
        page.get_by_label("Destination agency").select_option(label="Example partner")
        page.get_by_label("Purpose shared with partner").fill("Consent-linked appointment")
        page.get_by_label("Follow-up date").fill(date.today().isoformat())
        page.get_by_label("Link an existing external-sharing consent").check()
        page.get_by_label("External-sharing consent", exact=True).select_option("consent_test")
        page.get_by_role("button", name="Preview partner copy").click()
        page.get_by_role("button", name="Client approves these fields").click()
        linked = page.get_by_role("article").filter(has_text="Consent-linked appointment")
        expect(linked.get_by_role("button", name="Save approved partner copy")).to_be_visible()
        page.evaluate("""async () => {
          const {useAuthStore} = await import('/src/store/authStore.js');
          const {loadSecureRecord, saveSecureRecord} = await import('/src/utils/storageEngine.js');
          const key = useAuthStore.getState().vaultBKey;
          const grant = await loadSecureRecord(key, 'consent_test', 'B');
          await saveSecureRecord(key, grant.id, {...grant, status:'REVOKED'}, 'B');
        }""")
        linked.get_by_role("button", name="Save approved partner copy").click()
        expect(linked.get_by_role("status")).to_contain_text("revoked")
        linked.get_by_role("button", name="Withdraw approval").click()
        expect(linked.get_by_role("heading")).to_contain_text("Withdrawn")
        visit("/resources")
        card = page.locator(".availability").first
        card.get_by_role("button", name="Record availability check").click()
        card.get_by_label("Availability", exact=True).select_option("Waitlist")
        card.get_by_label("Confirmation source").fill("Synthetic intake desk")
        card.get_by_role("button", name="Save availability").click()
        expect(card).to_contain_text("Waitlist")
        visit("/referrals")
        visit("/resources")
        expect(page.locator(".availability").first).to_contain_text("Synthetic intake desk")
        browser.close()
    print("Verified contact preferences, approved export, delivery, acknowledgement, follow-up, discreet PDF, revoked consent and persisted availability.")


if __name__ == "__main__":
    main()
