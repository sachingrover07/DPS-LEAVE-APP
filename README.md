# DPS LEAVE

Phone-friendly installable PWA starter for school staff leave requests.

## Included

- The school's printed Leave Performa as a phone form: block, name, designation, subject, dates, days, reason
- Period-wise work table (up to 20 entries). Each teacher adds their periods once; the phone remembers class, period and subject, and the teacher ticks the ones missed. Mother Teacher can be chosen in the 1–2 and 3–4 blocks. Class, designation, period, subject and reason lists are at the top of `app.js`, for teaching staff
- Non-Teaching staff get the shorter Dasmesh Group of Schools performa
- Finger signature, and an A4 print / PDF that looks like the paper performa
- Staff details can be remembered on the phone (never the reason or signature)
- Installable PWA with a network-first offline copy

## Sending to the school

`apps-script/Code.gs` runs inside the school's own Google Sheet. It checks the teacher's own code, saves the request in the `Leaves` tab, keeps the performa PDF in the `DPS Leave Performas` folder in Drive (linked from the row) and emails it to the school.

1. In the school's Google account make a new Google Sheet, then open Extensions > Apps Script and paste `apps-script/Code.gs`.
2. Run `setup` once and allow the permissions.
3. Fill in the email in the `Settings` tab. Put the staff names in the `Teachers` tab, with a code of at least 5 letters or numbers for each. The menu DPS Leave > Make missing codes fills the empty ones. Give each person only their own code. Set Active to NO to stop a code.
4. Deploy > New deployment > Web app, "Execute as: Me", "Who has access: Anyone".
5. Put the web app address in `SEND_URL` at the top of `app.js`. While it is empty the app only prints.

After changing `Code.gs`: paste it again, run `setup`, then Deploy > Manage deployments > Edit > Version: New version. This keeps the same address.

The names, codes and email stay in the Sheet. Never put them, passwords or keys in this repository: it is public. A leave is accepted only when the name and that person's own code match. Staff who are not in the `Teachers` tab yet use the one school code in `Settings`; when everyone is listed, empty that code.

The app shows matching names after 3 letters. Anyone with the app's link can search this way, so names, designations and blocks are not secret; codes are never sent to the app.

## Run locally

Serve this folder through a local web server (service workers require localhost or HTTPS). For example, from this directory run `python -m http.server 8000`, then open `http://localhost:8000`.
