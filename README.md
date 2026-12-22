# JOMFIT

Journey for Obesity Management through Fitness, Intake and Treatment. A 12-month adult obesity programme for primary care: enrolment, then visits at 1, 3, 6, 9 months and 1 year. Based on the Malaysian CPG Management of Obesity, 2nd ed. (2023).

**No patient data lives in this repository.** Records sit in the clinic's own Google Sheet, and InBody photos in the clinic's own Google Drive.

| File | What it does |
|---|---|
| `index.html`, `style.css`, `logo.png`, `app.js`, `forms.js`, `dash.js`, `charts.js` | The page |
| `art.js` | Icons and drawings (original) |
| `steps.html` | The patients' weekly step page. Each patient gets a private link or QR code |
| `inbody.js`, `ocr/` | Reads an InBody report from a photo, on the device |
| `qr.js` | Draws QR codes (MIT licence) |
| `config.js` | The app's name and colours (`tropika`, `bunga` or `langit`). Also change it in `index.html` and `Code.gs` |
| `logic.js` | Clinical rules. Run `node test.js` after any change |
| `demo.js` | Made-up patients, shown until a sheet is connected |
| `Code.gs` | Google Apps Script backend. Paste it into the Sheet, it does not run on GitHub |

## 1. Google Sheet

1. Create a Google Sheet, for example **JOMFIT register**.
2. **Extensions > Apps Script**. Delete the sample code, paste all of `Code.gs`, save.
3. Choose the function **setup**, press **Run**, approve. It creates the tabs below and a private Drive folder, **JOMFIT InBody reports**, beside the Sheet. Google will ask permission for Sheets and Drive.
4. Copy the **clinic passcode** from the Execution log.
5. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**. Copy the address ending in `/exec`.

After any change to the code: **Deploy > Manage deployments > Edit > New version**. The address stays the same.

| Tab | What is in it |
|---|---|
| `All records` | Everything keyed in, in plain words: one row per enrolment, visit and InBody result, with BMI, weight change and a link to the InBody photo. **Read or export this one.** It is rebuilt every hour, so do not type in it. To update it now: menu **JOMFIT > Refresh** |
| `Dashboard` | Programme counts and charts, rebuilt hourly |
| `Patients`, `Visits`, `InBody`, `Steps` | The app's own storage, saved at once. Do not edit or sort by hand |
| `Log` | Who saved what, and when |

## 2. GitHub Pages

**Settings > Pages > Deploy from a branch > main > / (root)**. On a free GitHub plan the repository must be public for this.

## 3. Connect

Open the page, press **Connection**, and enter the `/exec` address, passcode and your initials. The address is remembered on that device; the passcode is asked for again each time the browser is closed.

**Already set up an earlier version?** Paste the new `Code.gs`, run **setup** again (it keeps your data and passcode, and asks for Drive permission), then deploy a **New version**.

## Steps from patients

Open a patient, then **Steps > Make step link**. The patient scans the QR code and once a week types daily steps from any watch or phone. JOMFIT averages the 7 days up to the latest entry (at least 4 days needed) and fills in "Steps a day" at the next visit if the latest entry is under 2 weeks old. iPhone users can set up automatic sending with the Shortcuts steps shown on the same page.

- The link holds a random code, no name or number. It can only add steps from the last 35 days, and only while the patient is Active.
- **Replace link** stops the old one at once.

## InBody from a photo

Open a patient, then **InBody > Take or choose a photo**. The first photo loads about 8 MB. The values are read in the browser. Staff must compare them with the report and tick a box before saving.

When the result is saved, a copy of the photo goes to **JOMFIT InBody reports** in Google Drive, named by registration number and date. Cover the name and IC number first with **Cover name and IC**: those parts are blacked out in the saved copy. Untick the box to save the values without the photo. Open **Photo** in the InBody history to view, download or remove it.

Tested on mock reports only: check it against your own InBody model first.

## Privacy

- Use the clinic registration number. Do not enter IC numbers or full names in any field. Anything typed into "Add your own" is offered to every user for every patient.
- Anyone with both the address and the passcode can read the register. Run `newPasscode` when staff leave.
- Keep the Google Sheet and the photo folder private. The folder is created where the Sheet is, so if that folder is shared, the photos are shared too. Every save is listed in the `Log` tab.
- To remove a wrong entry, set it to **Entered in error**. It stays in the sheet but leaves every count.

## Definitions to state in any report

- **Obesity**: BMI 27.5 or above.
- **Screened for complications**: BP, glucose, lipids, sleep apnoea and liver all done. The CPG names the indicator but not the set.
- **Visit windows** (days from enrolment): 1 month 14 to 60, 3 months 61 to 137, 6 months 138 to 228, 9 months 229 to 319, 1 year 320 to 410. The weight used is the one nearest the target day.
- **Activity minutes** leave out strength, stretching and balance work.
- The `Dashboard` tab in the sheet refreshes hourly and counts the programme group only.

Decision support for adults only. The prescriber stays responsible; check the current product leaflet.

Safety checks read the medicine's typed name. A medicine the tool does not recognise is saved but not checked.
