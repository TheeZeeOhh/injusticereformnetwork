# Sanctuary Enterprise

Sanctuary is a local-first health and legal casework application built for community navigators in Baltimore. A navigator can manage an intake, prepare a referral with the client, track the partner’s response, and give the client a printable plan. General casework uses Vault A. Vault B has a separate passphrase for sensitive records and can remain locked during an ordinary referral.

**Public source edition.** This branch adds navigator handoffs to the public Sanctuary application. Use synthetic data to evaluate this checkout. Verification of another desktop installation applies to that installation’s exact build. This repository includes an internal security review and a pilot checklist. [Security review](SECURITY-AUDIT.md) · [Pilot checklist](docs/pilot-readiness-checklist.html)

## Run locally

Use Node.js 22.12 or newer and npm. Git, Bash, and Python 3 are also used by parts of the full test suite. Run these commands from a development machine.

```sh
git clone --branch feature/navigator-handoffs --single-branch https://github.com/TheeZeeOhh/injusticereformnetwork.git sanctuary
cd sanctuary
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local address printed by Vite. Complete the navigator setup and enroll a strong passphrase for this browser profile. The Clients screen offers a sample roster in development mode. You can also create a fictional client and save their chart. Keep using the same browser profile, hostname, and port to reopen that vault.

## Try a handoff

1. In **Clients**, open the chart. Set the safe contact method, chosen contact name, voicemail restriction, and any other contact instructions. Save the chart. The reminder composer checks both the contact method and saved SMS permission.
2. In **Inter-Agency Referral → Agency Network**, add a partner and its contact details. In **Referrals**, select a client and destination. Describe the purpose in words the client approves. Select the optional fields, assign a follow-up owner, and choose a date.
3. Choose **Preview partner copy** and read it together. The partner sees the destination, purpose, and selected fields. Selecting the number includes the contact instructions shown in the preview. Choosing **Client will initiate** excludes the callback number. The client’s chart name, case ID, internal owner, and due date are excluded from the partner file.
4. Record the client’s approval. **Save approved partner copy** creates a readable text file for delivery through the channel you and the client choose. Saving a copy and delivering it are separate actions. Enter the delivery method when sent, then record the person who acknowledged receipt. Record completion or decline when the outcome is known.
5. Open **Due follow-ups** to find open items due today or earlier. Select a client to reopen their history. Older referrals keep their original status. A historical entry without a due date stays in the client’s history.
6. Open **Take-home plan** and write the next steps in the client’s own words. Select the lines to include. **Start discreet copy** clears the selection so the client can choose again. **Save printable PDF** exports the preview under a neutral filename. The working draft lasts only while that client’s handoff screen is open.

### Consent and exports

Approval is specific to one partner and one field selection. **Withdraw approval** stops further exports from an approved handoff. A copy already saved or delivered remains in its recipient’s possession. Changes to selected contact details require a new review before export.

A navigator with a consent-management role can optionally link an active external-sharing consent from Vault B. Open Vault B, select a matching client grant, and review its scope against the proposed disclosure. The app checks the grant again before approval, partner export, and recording delivery. A revoked or expired grant blocks those actions. Vault A holds an opaque per-referral reference. The partner file excludes the internal grant, clinical notes, and Vault B records.

### Resource availability

In **Resource Navigator**, find a provider and choose **Record availability check**. Record the date, confirmation source, intake status, walk-in policy, and required documents. A subsequent navigator can update the check or mark the listing as needing rechecking. The check is local to this vault. Its date describes the last observation and does not guarantee a current opening.

## How the application fits together

| Component | Responsibility |
| --- | --- |
| React and Vite | Navigator interface, casework forms, contact preferences, referral history, resource directory, and document previews |
| IndexedDB and WebCrypto | Local encrypted records, passphrase-derived keys, separate vaults, and signed backup workflows |
| Tauri and Rust | Desktop shell, operating-system integration, native file dialogs, and USB-related features |
| Optional operational service | Express and Prisma service on loopback for operational telemetry. The referral workflow runs locally without it. |

The broader app includes intake, scheduling, medication and HRT tracking, consent records, evidence handling, document generation, transportation, vouchers, and staffing. Audio intake can require a model download. External integrations such as telehealth and SMS have their own configuration and network requirements. The new referral workflow performs local reads and writes and exports files only on request.

## Build and verify

```sh
npm test
npm run lint
npm run build
npm run preview -- --host 127.0.0.1
```

For the handoff unit tests alone, run `npm test -- src/utils/handoff.test.js src/utils/referralConsent.test.js`. For a browser walkthrough, run the Vite **development** server in one terminal. In a second terminal with Python Playwright, Chromium, and Poppler’s `pdftotext` available, run the following command. The check creates a disposable browser profile, seeds synthetic records, exercises the screens, and reads back both exported files.

```sh
SANCTUARY_TEST_URL=http://127.0.0.1:5173 python3 scripts/check-handoff.py
```

For desktop development, install Rust and the Tauri v2 system prerequisites for your OS. On Linux the app also uses WebKitGTK, libusb, and a secret-service/keyring provider. Run `npm run tauri dev` for a desktop session or `npm run tauri build` to produce the platform bundle in `src-tauri/target/release/bundle/`. A web build exercises a different runtime from a packaged desktop build. Record the Git commit and installer digest when qualifying a package for use.

## Source guide

- [Referral screen](src/pages/ReferralTracker.jsx) and [handoff components](src/pages/handoff) implement partner selection, approval, follow-ups, checks, and take-home plans.
- [Consent checks](src/utils/referralConsent.js) and [field-selection rules](src/utils/handoff.js) define what each handoff can share.
- [Storage engine](src/utils/storageEngine.js), [crypto engine](src/utils/cryptoEngine.js), and [backup engine](src/utils/backupEngine.js) implement local persistence and key handling.
- [Native desktop project](src-tauri), [operational service](server), and [design and verification documents](docs) cover the other parts of the application.

## Feedback and contributions

Open a GitHub issue with the branch, revision, operating system, runtime, and steps using fictional records. Use synthetic examples in screenshots, test fixtures, and attachments. For changes, target the `sanctuary-app` branch, describe the workflow affected, and include the checks you ran.

## License and attribution

Based on Sanctuary, created by Aziza Okoro / ThriveBMore / Radiant Threshold Staffing Solutions, Baltimore, Maryland. Licensed under the Sanctuary Community Source License v1.0.

Copyright © 2024–2026 Aziza Okoro. Developed for the Injustice Reform Network. The public repository retains the project’s community-use, redistribution, attribution, and commercial-use terms. [Read the full license](LICENSE).
