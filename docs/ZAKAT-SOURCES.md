# Zakat method: sources and open gaps (internal, not published)

**Owner decisions 2026-11-29:** (1) Al-Azhar is the primary reference ("الأزهر هو الأساس"). (2) "Rulings must come from Al-Azhar and Dar al-Ifta, with the decision text available to whoever wants to check it." The site therefore uses `zakatAzhar()` (public/js/zakat.js): every rule is tied to a ruling id in `RULINGS` with body, title, number, date, verbatim quote and official link, and every result lists the rulings it used; `azharHtml()` in zakat-view.js shows them. Any case with no Al-Azhar or Dar al-Ifta text is blocked and the user is referred to Dar al-Ifta (107 / e-fatwa). `zakatElewa()` and `zakat()` remain only as internal comparison tools.

Rulings used by zakatAzhar: AZ-41527 (nisab 85 g of 21k, 2.5%), AZ-91309 (Hijri year; additions join and are zakated once at hawl end; due debts deducted; jewelry beyond customary added to savings), AZ-49664 (adornment jewelry exempt, chosen view), Dar al-Ifta 8343 (intent decides; saving is zakatable; change of intent starts the hawl, quoting al-Mughni), Dar al-Ifta 8426 (21k basis). Zakat day = Hijri anniversary of the day the total reached nisab (not a personal date). Blocked with referral: broken jewelry, jewelry beyond customary (whole vs excess unclear), a dip below nisab during the year, sold items, a missing day 30.

Earlier note: Where an Al-Azhar (or Dar al-Ifta) ruling exists it wins; Elewa's method fills only what Al-Azhar does not address (fixed personal zakat date, pooled snapshot). Nisab: 85 g of 21k (`nisabBasis: '21k-azhar'`, set in `public/js/zakat-view.js`). Cases with no Al-Azhar ruling stay blocked with no amount.

Status: preparation only. Not a fatwa, not reviewed by a scholar. The calculator is not wired into any public page.
Method name in code: `elewa-annual-date`. Built on Dr. Basem Elewa's individual-zakat approach, chosen by the site owner.

## Rules and where each comes from
| Rule | Source | Elewa? |
|---|---|---|
| One pooled base (gold, cash, other zakatable assets), 2.5% of the whole base, fixed personal Hijri zakat date, no tracking during the year | Petroli podcast (Baheth 474403) | Yes |
| Nisab 85 g of 24k, Hijri year, full ownership | LinkedIn post 2024-09-22 | Yes |
| Jewelry: purpose at purchase decides. Bars, coins, scrap always zakatable | LinkedIn post 2026-08-23 | Yes |
| What exists on the zakat date counts, whether it rose or fell; no hawl per addition | LinkedIn posts 2025-01-02, 2024-09-01 | Yes |
| Adornment exemption conditions (lawful, present use, customary amount, wearable); broken jewelry zakatable with a new hawl from the break | Contemporary zakat issues symposium (al-Zuhayli, Fiqh al-Islami) | No, borrowed |
| Change of purpose to saving or trade starts the hawl at the intention date | Dar al-Ifta Egypt fatwa 20631 (quoting Ibn Qudama) | No, borrowed |
| Broken jewelry kept for repair | Separate scopes, no conflict: recasting needed = zakat (encyclopedia, symposium); solder-fixable with repair intent = no zakat (encyclopedia, Malik) | Not addressed by Elewa; engine blocks (no amount) until a fixability answer is modeled |
| 2-day sighting margin on the hawl end | Dahabology product gate | Not fiqh |

## Engine behavior on gaps (fails closed, no amount given)
- First hawl, total may have dipped below nisab: BLOCKED unless the user confirms it stayed at or above nisab. Elewa (Baheth 474403 ~07:01) says not to follow in-year changes when using a fixed date, but nothing found from Elewa addresses a first-year dip, so that statement is quoted here and NOT extended. The schools differ (Kuwaiti Fiqh Encyclopedia vol. 18, "ma yaqta hukm al-hawl": Maliki, Shafii, Hanbali and Zufar require the nisab all year for gold and silver; Hanafi require it at both ends only). None of this is Elewa. Needs a specialist.
- Later years: earlier years' payment status not modeled; user must confirm settled.
- Zakat date on Hijri day 30 when the month has 29 days: no source found. The account UI asks for a fixed day 1 to 29 (Elewa tells each person to pick a fixed date, e.g. 1 Ramadan). The engine still blocks if day 30 is given and absent, and if the nisab date is day 30 with no day 30 a year later.
- Broken jewelry kept for repair: blocked (no amount). The sources split by case (recasting needed vs solder-fixable, then intent, see the section below); the engine does not model that split yet. Elewa gives no ruling for broken jewelry.
- Snapshot date: the engine first finds the latest occurrence of the personal zakat date on or before asOf, and counts only gold held (or zakatable) on that date. Gold bought after it is listed as `after-zakat-date` and counts from the next zakat date. Other assets and the price are read as of that date.
- First zakat date versus a later one: decided by whether the hawl completed after the previous occurrence of the zakat date (not a fixed day count).
- Sold items, debts beyond one net figure, cash history: not modeled.
- Legacy `zakat()` multi-method function stays as a comparison tool; it has no defaults and blocks unless every method is chosen.

## Who answers what
The user can answer (facts about his own gold): purchase date, karat, grams, purpose at purchase, whether worn, funds source, when the cash reached nisab, whether he stayed above nisab, whether earlier years were paid, his personal zakat date.
Needs source or scholar grounding (not the user's choice): the four gaps above and the borrowed rules. The user should not be asked to pick between rulings.

## Integration (page /zakat/, hidden: noindex, not in the nav)
The user enters each piece on the page (type, karat, grams, purchase date, purpose, and for adornment: within custom, change-of-purpose date); the page takes the current price from quotes.json, runs `zakatAzhar()` with nisab 85 g of 21k, and shows each Al-Azhar / Dar al-Ifta ruling it applies (quote + link). Nothing typed on the page is saved to the account: there is no `users/{uid}/zakat/...` document, and the Firestore rules allow only `gold/items` and `gold/inv_*`. Not offered: Gregorian-date option (Elewa allows it with 2.5775%), silver and trade goods modeled beyond one net figure, sold items.

## Source conflicts, verified against the pages (2026-11-29 02:10, internal)
Text supplied by Ahmed (WhatsApp, 2026-11-28 18:04, his 18:06 note: a primary reference, not under Basem Elewa's name): nisab 85 g; the year must pass ("وحال عليه الحول"); karat conversion grams x karat / 24; 2.5%; mixed karats converted and summed. It does not say what happens when the holding drops below nisab inside the year, or how additions made during the year are counted.

1. Hawl and additions.
   - Elewa, LinkedIn 2024-09-22: nisab "يقعد معاك سنة هجرية". Elewa, LinkedIn 2025-01-02: pick one fixed hawl day and zakat what you hold on that day each year, "سواء زاد او نقص"; "العبرة بالموجود في تاريخ الحول". Neither post says what applies to a first-year dip. A commenter asked exactly whether it is the balance on the day or the minimum over the year; the page shows no answer from him.
   - Kuwaiti Fiqh Encyclopedia vol. 18, "ابتداء الحول" (https://shamela.ws/book/11430/11138): a gain of the same kind joins the original and shares its hawl (Hanafi, via Bada'i al-Sana'i 2/13-14); Maliki: does not join if the property is cash/coin ("عين"); Shafii and Hanbali: does not join, it starts its own hawl.
2. Dip below nisab inside the year. Same encyclopedia, "ما يقطع حكم الحول" (https://shamela.ws/book/11430/11139), item 4: Maliki, Shafii, Hanbali and Zufar (from the Hanafis), outside trade goods: nisab must exist through the whole year; a dip cuts the hawl. For trade goods: Hanbali cut it; Maliki and the stronger Shafii view, and Zufar, only need it at the end. The Hanafi position beyond that sentence is cut off on the fetched page and was not read.
   Consequence: the engine's rule that the first hawl is blocked unless the user confirms he stayed at or above nisab matches the majority; the fixed-day approach (Elewa) and the per-lot approach differ for money added during the year.
3. Not re-verified tonight: broken jewelry kept for repair (Malik, Muwatta 675; symposium, shamela book 384 page 7703), worn jewelry exemption, Hijri day 30. Previous notes above stand.
Neither side is chosen here. No amount is shown for a case without a recorded source.

### Added 2026-11-29 02:14: broken jewelry and worn jewelry (pages read)
- Worn jewelry. Kuwaiti Fiqh Encyclopedia vol. 18 "زكاة الحلي" (https://shamela.ws/book/11430bu/10857 and /10858): all agree zakat is due on jewelry used in a forbidden way and on hoarded jewelry not meant for any use; they differ on permitted worn jewelry. Maliki, Hanbali and Shafii (old position, and one of two in the new, the one relied on in the school) say no zakat on permitted worn jewelry. The Hanafi position is on the following page (/10859 returned no body text) and was not read tonight, so it is not restated here.
- Broken jewelry. Same encyclopedia "حكم انكسار الحلي" (https://shamela.ws/book/11430bu/10860, /10861), among those who exempt worn jewelry: broken but still wearable, no zakat (Shafii, Hanbali; Hanbali if no intent to stop wearing); broken so it needs melting and recasting, zakat due and the hawl starts at the break (Maliki, Shafii); broken with intent to repair, no zakat (Maliki, Shafii, Hanbali). Muwatta (Malik, https://www.islamweb.net/ar/library/content/7/600/): broken gold meant for repair and wearing is like household goods, no zakat.
  Symposium (Zuhayli, Fiqh al-Islami wa Adillatuh, https://shamela.ws/new.php/book/384/7703, recommendation d): jewelry that cannot be worn without melting and recasting is zakatable, new hawl from the break. It states no repair-intent exception in the item as fetched. Whether the symposium item covers repair-intent pieces is unresolved: the item as fetched is silent on repair intent, which is not shown to be a contradiction with the schools.
- Elewa: no source found on broken jewelry (as already recorded).

### Added 2026-11-29 02:17
- Worn jewelry, Hanafi position (https://shamela.ws/book/11430bu/10859): the Hanafis, and the Shafii in the other new position, say zakat is due on permitted worn jewelry (Hadith of Abdullah ibn Amr, two thick gold bangles, Abu Dawud 2/212). So for permitted worn jewelry the schools themselves split: Maliki, Hanbali and Shafii (relied-on view) exempt, Hanafi and the other Shafii position require. Ahmed's text is silent; Elewa decides by purchase intent.
- Hijri day 30 / 29-day month: searched again, only calculators and guides, no ruling found. Stays "no source, no amount".

### Case status (what each case has, as of 2026-11-29 02:17)
| Case | Ahmed's 18:04 text | Sources found | Status |
|---|---|---|---|
| Nisab 85 g pure, 2.5%, karat conversion, mixed karats summed | states it | Elewa 2024-09-22 agrees | Settled by his text, tested |
| Hawl completes a year | states it | Elewa 2024-09-22 agrees | Settled |
| First-year dip below nisab | silent | schools split; Elewa silent | No source on his side; engine blocks until user confirms stayed above |
| Additions during the year | silent | schools split; Elewa pools on the fixed day | Open, per-lot kept |
| Worn jewelry | silent | schools split; Elewa by purchase intent | Open |
| Broken jewelry for repair | silent | Separate scopes, no conflict: needs melting/recasting = zakat from the break (encyclopedia, symposium item d); solder-fixable with repair intent = no zakat (Maliki, Shafii, Hanbali, Malik); solder-fixable with bullion/hoard intent = zakat; no intent = Shafii zakat, Maliki none. Elewa silent | Engine blocks until a fixability answer is modeled; not implemented |
| Hijri day 30 | silent | none | Open, engine blocks |

## Broken jewelry: repair versus recasting (corrected 2026-11-29)

Separate factual scopes, not a conflict. Kuwaiti Fiqh Encyclopedia vol. 18 p. 115, "حكم انكسار الحلي" (https://shamela.ws/book/11430bu/10860 and /10861), among those who exempt worn jewelry:
- Break does not stop wearing: no effect, no zakat (Shafii, Hanbali; Hanbali adds: unless he intends to stop wearing it).
- Break stops wearing and needs melting and recasting ("سبك وصوغ"): zakat due, hawl from the break (Maliki, Shafii).
- Break stops wearing but no recasting needed, fixable by soldering ("الإلحام"): intent to make it bullion or hoard it = zakat from the break (Maliki, Shafii); intent to repair = no zakat (Maliki, Shafii, Hanbali); no intent = zakat per Shafii, none per Maliki, Hanbali none if the break prevents use absolutely.
Symposium item d (https://shamela.ws/new.php/book/384/7703): zakat on shattered jewelry usable only after melting and recasting, new hawl from the break. Same scope as the recasting case; it does not address soldering. Malik, Muwatta (https://www.islamweb.net/ar/library/content/7/600/): broken gold the owner wants to repair and wear is like household goods, no zakat. Same scope as the soldering plus repair case.
al-Mawardi, al-Hawi al-Kabir (https://www.islamweb.net/ar/library/content/94/1275/): large break preventing wear: hoard intent = zakat, one saying; intent to repair and add work = the jewelry ruling, which has two Shafii sayings (not an outright exemption); no intent = al-Shafii keeps jewelry status, his companions say zakat. It does not separate soldering from recasting.
Secondary: youm7 report of a Dar al-Ifta fatwa secretary (2024-11-14) says a broken piece loses the exemption and does not discuss repair intent (silent). Dar al-Ifta 22484 (2025-12-28) does not discuss breakage.
Elewa-method: Elewa's fetched material has no broken-jewelry ruling. Using these attributed sources to supplement it is an open scope question; nothing here claims Elewa said it.
Engine: unchanged. Repair is blocked, recasting-and-sell computes. The recast/solder question plus intent is not modeled.

## Hijri day 30

Design handling, not a fatwa scope: the engine already returns "blocked, no amount" when the user's Hijri day does not exist in a year. Searched IslamWeb 310993, 40803 and calculators: they say the due day is the same Hijri day and month; none addresses a missing day 30. Stays a documented design limitation.

## Al-Azhar and Dar al-Ifta, read 2026-11-29 (primary pages)
Requested by the owner: settle open cases from Al-Azhar and Elewa. Pages read in full:
- Al-Azhar Fatwa Center, "فتوى: حكم زكاة الحلي" (2020-02-23, https://azhar.eg/fatwacenter/%D8%A7%D9%84%D8%B1%D8%A6%D9%8A%D8%B3%D9%8A%D8%A9/ArtMID/12814/ArticleID/49664/): Hanafi: zakat on jewelry always; majority (Maliki, Shafii, Hanbali): none, on condition it is for use and adornment and within a reasonable amount without excess. Chosen for fatwa: jewelry for personal use/adornment is exempt; following the Hanafi view is allowed ("الخروج من الخلاف مستحب").
- Al-Azhar Fatwa Center, "ما هو نصاب زكاة المال؟" (https://azhar.eg/fatwacenter/fatwadetails/ArtMID/7551/ArticleID/41527/): nisab of gold is 85 g of **21k**, or its equivalent in money; silver 595 g; 2.5%.
- Al-Azhar Fatwa Center, "في 15 نقطة .. أحكام زكاة المال" (https://azhar.eg/fatwacenter/fatwa/moamalaat/ArtMID/7986/ArticleID/91309/): full ownership, Hijri year, net of debt; nisab 85 g of 21k; savings, deposits and gold/silver held for saving, or jewelry beyond customary adornment, are added to the money; due debts are deducted, guaranteed receivables added; **money gained during the year is added to the nisab money and zakated once at the end of the hawl (al-rajih)**; zakat is due at once when due; may be paid in instalments for need.
- Dar al-Ifta Egypt, fatwa 8426 (2024-08-11, Shawki Allam, https://www.dar-alifta.org/ar/fatwa/details/21692/): the fatwa chooses 21k for the nisab (not 18 or 24), following custom and the views of a group of jurists, balancing rich and poor.

Secondary (owner-supplied, not used as rulings): njbaa.sa/posts/17 (85 g of 24k, adornment disputed, refer to a mufti); store.quranb.org.sa News/1361 (85 g pure, majority exempt adornment, value on the hawl day, gold and cash pooled); albagshijewelry.com "الزكاة على الذهب" (85 g of 24k, hawl from reaching nisab and keeping it through the year; its claim that Saudi scholars follow the Hanafi school is not reliable). A press item (elbalad 6604035) restates the Azhar jewelry answer.

### What this settles, and what it does not
| Case | Before | After these pages |
|---|---|---|
| Nisab karat | 85 g of 24k (owner's 18:04 text, Elewa) | **Conflict:** Al-Azhar and Dar al-Ifta say 85 g of **21k** (= 74.375 g pure). The engine now requires `nisabBasis: '24k-elewa' \| '21k-azhar'` and blocks without it; which one the site uses is the owner's decision |
| Additions during the year | Open (schools split) | Settled for the pooled method: added and zakated once at the hawl end (Al-Azhar, al-rajih), same as Elewa's fixed-date snapshot |
| Worn jewelry for adornment | Open | Settled: exempt within a customary amount (Al-Azhar chosen view; Dar al-Ifta 20631), matches the engine's adornment checks |
| Jewelry beyond customary amount | Blocked (symposium: excess only) | Al-Azhar adds it to savings, wording does not say whole or excess. Stays blocked |
| First-year dip below nisab | Blocked unless confirmed | Not addressed by these pages. Stays blocked |
| Broken jewelry kept for repair | Blocked | Not addressed by Al-Azhar or Dar al-Ifta pages found. Stays blocked |
| Hijri day 30 | Blocked | Not addressed. Stays blocked |

Elewa: no further primary text could be read (LinkedIn and the book "الزكاة" listings are not readable from here; the Petroli podcast page lists "أحكام ونصاب زكاة الذهب" as a topic only). His book is the likely full source for his cases and should be read before publishing.
