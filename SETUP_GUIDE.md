ROLLCALL – SETUP GUIDE (Windows)         one-time setup, about 20 minutes
=====================================================================

WHAT YOU GET
  • Every morning you press "Generate QR" for a site and send the link to that site's supervisor on WhatsApp.
  • After TBT the supervisor opens the link – a big QR appears on his phone.
  • Each labourer scans it with the normal Android camera (nothing to install), types HIS PHONE NUMBER, taps the big green button.
  • At night you press Data > Refresh All in Excel. The scanned days appear as BLUE cells on the site sheets.

YOU NEED
  • A Windows laptop with internet.
  • A free Cloudflare account (cloudflare.com > Sign up – email + password).
  • The folder "rollcall" from the zip file, unzipped to  C:\rollcall


STEP 1 – INSTALL NODE.JS (once)
  1. Go to  nodejs.org  and download the button that says "LTS".
  2. Run the installer, keep pressing Next, then Finish. Restart the laptop.

STEP 2 – OPEN POWERSHELL IN THE FOLDER
  1. Open File Explorer, open  C:\rollcall
  2. Click once in the address bar (where it shows C:\rollcall), type   powershell   and press Enter.
  3. A blue window opens. Every command below is typed there, followed by Enter.

STEP 3 – INSTALL THE TOOL
      npm install

STEP 4 – LOG IN TO CLOUDFLARE
      npx wrangler login
  A browser opens. Click "Allow". Come back to the blue window.

STEP 5 – CREATE THE DATABASE
      npx wrangler d1 create rollcall-db
  The window prints a block containing a line like:   database_id = "1234abcd-...."
  1. Copy the long code between the quotes.
  2. Open  C:\rollcall\wrangler.toml  with Notepad.
  3. Replace   PASTE-YOUR-DATABASE-ID-HERE   with that code. Save and close.

STEP 6 – CREATE THE TABLES
      npx wrangler d1 execute rollcall-db --remote --file=schema.sql
  If it asks "Ok to proceed?" type  y  and Enter.

STEP 7 – PUBLISH THE APP
      npx wrangler deploy
  When it finishes it prints your address, like:
      https://rollcall.YOURNAME.workers.dev
  (YOURNAME is chosen by Cloudflare for your account – it is NOT just "rollcall.workers.dev".)
  If it asks to register a workers.dev name, type a name you like and press Enter.
  WRITE THIS ADDRESS DOWN.

STEP 8 – SET YOUR TWO SECRETS
  A) Your admin PIN (only you will know it – 6 digits is good):
      npx wrangler secret put ADMIN_PIN
     type the PIN, press Enter.
  B) The private key that lets Excel read the attendance. First create a random one:
      -join ((48..57)+(97..122) | Get-Random -Count 24 | % {[char]$_})
     copy the result, then:
      npx wrangler secret put EXPORT_KEY
     paste it, press Enter.

STEP 9 – OPEN THE ADMIN PAGE
  Browser > your address followed by /admin   e.g.  https://rollcall.YOURNAME.workers.dev/admin
  Enter your PIN. Add it to your phone's home screen if you like.


FIRST-TIME DATA LOAD (once, then whenever you add people)
  1. Excel > main sheet > click the small [+] above column Z. Column Y (PHONE) appears.
     Type each worker's phone number there (8 digits, e.g. 50123456). Click [-] to hide it again.
  2. Open sheet QR_ROSTER, select columns A to D (all rows), Ctrl+C.
  3. RollCall admin > "Workers" tab > click in the big box > Ctrl+V > Import.
  New labourer later? Type his phone in column Y of the main sheet and repeat steps 2-3 (safe to repeat).


EVERY MORNING
  1. Admin > "QR codes" tab. Type the site name EXACTLY like the Excel tab (Wafra, Al-Zour ...).
     Pick the date, enter the supervisor's WhatsApp number once (it is remembered), press Generate QR.
  2. Press the green WhatsApp button – it opens WhatsApp with the message ready. Send.
  3. The supervisor opens the link after TBT. The QR is valid for 8 hours (press "Re-open 8h" if needed).
  4. Watch the live list on the same page: who has scanned and when.

WORKER NOT FOUND (new / casual labourer)
  If a number is not in the system the labourer's phone shows an orange screen. The supervisor types the
  worker's name and picks the team. He is marked present but waits in admin > "New workers".
  You confirm (add Civil ID) or reject. Only CONFIRMED people go to Excel.

EVERY NIGHT
  Excel > Data > Refresh All. BLUE cells = present by QR. Type OT hours as usual.
  If you type 1 or 0 in a cell yourself, your entry always wins over the QR.

CONNECT EXCEL (once)
  1. Admin > "Excel link" tab > press Copy link.
  2. Excel > Data > Get Data > From Other Sources > From Web > paste the link > OK.
     (If it asks about credentials choose Anonymous > Connect.)
  3. A preview opens > press the small arrow next to Load > "Load To..." > "Existing worksheet" >
     sheet QR_DATA, cell A1 > OK.
  4. From then on:  Data > Refresh All.

IF SOMETHING GOES WRONG
  • Forgot the PIN:  run  npx wrangler secret put ADMIN_PIN  again with a new PIN.
  • Changed any file:  run  npx wrangler deploy  again.
  • "wrangler is not recognised": close PowerShell and repeat Step 2 inside C:\rollcall.
  • Anything else: send me the exact red error text.

COST: free. Cloudflare's free plan allows 100,000 requests a day – far more than you need.
PRIVACY: names are shown only to people who hold that day's QR link; the admin page needs your PIN;
         the Excel link needs the secret key. Never share the Excel link.
