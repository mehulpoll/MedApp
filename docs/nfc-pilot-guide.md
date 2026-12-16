# Starting the pilot with NFC tags

## 1. Buy the right tags
- **NTAG213, NTAG215 or NTAG216** ("NFC Forum Type 2"). Stickers, PVC cards and wristbands all work. NTAG213 is enough for a DTM ID and is the cheapest.
- **Don't buy** "MIFARE Classic 1K" cards or 125 kHz "RFID" cards. Most phones can't write them.
- For 10–20 pilot users, a pack of 25–50 NTAG213 stickers or cards is plenty.

## 2. Set up each doctor's phone
1. Use an Android phone with NFC and open https://medapp-doctor.vercel.app in **Chrome**.
2. Turn on NFC: Settings → Connected devices (or Connections) → NFC.
3. In Chrome's menu, tap **Add to Home screen**.
4. Sign in. The first time you scan or write, Chrome asks to allow NFC. Tap **Allow**.
5. Open **Profile → Using NFC tags** and tap **Check a tag** with one of your tags. It should say "Blank tag, ready to write". This also shows you where the phone's NFC spot is.

## 3. Give each patient a tag
**Patient signs up first (usual pilot path)**
1. Invite the patient from the admin console (**Pilot users → Invite**) and send them the message.
2. The patient signs in and creates their Medical ID. Their tag ID (DTM-1234-5678) appears on Home under **My Tag IDs**.
3. Write it to a tag, either:
   - the patient taps **Write to tag** in their own app (Android and Chrome only), or
   - the doctor opens **New → Write an existing ID to a tag**, types the ID, and taps **Write to NFC tag**.
4. Hold the tag flat on the back of the phone until **Tag written** appears and the phone buzzes. Then tap **Test the tag** and hold it once more. **Tag works** means it's done.

**Walk-in patient without the app**
1. The doctor opens **New**, fills in the details, and taps **Create patient & tag ID**.
2. On the next screen, tap **Write to NFC tag**, then **Test the tag**.

## 3b. Writing tags with another app (e.g. NFC Tools)
Write a **URL / Link** record: `https://medapp-doctor.vercel.app/t/DTM-1234-5678` (the patient's tag ID at the end). Don't lock the tag. The DTM write button does the same thing.

## 4. Use it in a consultation
The doctor taps the scan button in the middle of the bottom bar and holds the patient's tag to the phone. The record opens and the doctor gets 10 days of access. The patient sees it in **Activity** and can revoke it in **Doctor access**. If tapping fails, type the ID printed on the tag. Tags that carry a link also work with the app closed: unlock the phone and tap the tag, and the record opens in MedTag (after signing in, if needed).

## 5. If writing fails
The app now says what went wrong:

| Message | What to do |
|---|---|
| No tag found | Move the tag slowly around the back of the phone (usually near the camera), remove thick or metal cases, hold still for 2 s |
| NFC is turned off | Settings → NFC → on |
| NFC permission is blocked | Chrome → lock icon by the address → Permissions → NFC → Allow |
| This tag type can't be written | Not an NTAG chip; use NTAG213/215/216 |
| The tag moved away | Hold it still until "Tag written" |
| This tag is locked | It's read-only; use a new tag |

Tip: write each ID on the card with a marker too, so the doctor can type it if a phone can't tap.
