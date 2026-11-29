# Zakat method: sources and open gaps (internal, not published)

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
| Broken jewelry kept for repair | Malik (Muwatta 675) vs symposium: they differ | Not addressed, engine blocks |
| 2-day sighting margin on the hawl end | Dahabology product gate | Not fiqh |

## Engine behavior on gaps (fails closed, no amount given)
- First hawl, total may have dipped below nisab: BLOCKED unless the user confirms it stayed at or above nisab. Elewa (Baheth 474403 ~07:01) says not to follow in-year changes when using a fixed date, but nothing found from Elewa addresses a first-year dip, so that statement is quoted here and NOT extended. The schools differ (Kuwaiti Fiqh Encyclopedia vol. 18, "ma yaqta hukm al-hawl": Maliki, Shafii, Hanbali and Zufar require the nisab all year for gold and silver; Hanafi require it at both ends only). None of this is Elewa. Needs a specialist.
- Later years: earlier years' payment status not modeled; user must confirm settled.
- Zakat date on Hijri day 30 when the month has 29 days: no source found. The account UI asks for a fixed day 1 to 29 (Elewa tells each person to pick a fixed date, e.g. 1 Ramadan). The engine still blocks if day 30 is given and absent, and if the nisab date is day 30 with no day 30 a year later.
- Broken jewelry kept for repair: blocked. Shafii sources (al-Bayan; al-Hawi) and Hanbali (Kashshaf al-Qina) differ from each other and from Malik, and all assume intention-of-use rules, not Elewa's intention-at-purchase rule.
- Sold items, debts beyond one net figure, cash history: not modeled.
- Legacy `zakat()` multi-method function stays as a comparison tool; it has no defaults and blocks unless every method is chosen.

## Who answers what
The user can answer (facts about his own gold): purchase date, karat, grams, purpose at purchase, whether worn, funds source, when the cash reached nisab, whether he stayed above nisab, whether earlier years were paid, his personal zakat date.
Needs source or scholar grounding (not the user's choice): the four gaps above and the borrowed rules. The user should not be asked to pick between rulings.

## Integration (local branch, not published)
Gold list items carry purpose, adornment checks, change-of-purpose date, and broken-jewelry date and plan. Zakat settings (price, date, other assets, prior years) live in users/{uid}/zakat/settings, covered by the existing rules. Not offered: Gregorian-date option (Elewa allows it with 2.5775%), silver and trade goods modeled beyond one net figure, sold items.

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
| Broken jewelry for repair | silent | schools and Malik exempt repair-intent pieces; the symposium item as fetched does not mention repair intent, so whether it covers it is unresolved (not shown to contradict); Elewa silent | Coverage unresolved, engine blocks |
| Hijri day 30 | silent | none | Open, engine blocks |

## Broken jewelry kept for repair: Shafii primary text (added 2026-11-29)

Source: al-Mawardi, al-Hawi al-Kabir, "Bab zakat al-hulli" (https://www.islamweb.net/ar/library/content/94/1275/), commentary on al-Shafii's "if her jewelry breaks, no zakat in it". Three cases:
- Small break, still wearable: same as sound jewelry (follows the jewelry ruling, which has two Shafii sayings).
- Large break that prevents wearing: (1) owner treats it as hoarded wealth: zakat due, one saying; (2) owner intends to repair and add work: it keeps the ruling of jewelry; (3) no intent to repair or keep: al-Shafii's text keeps it as jewelry, his companions say it is hoarded wealth and zakat is due.
Status: "intent to repair" is a Shafii-supported case (jewelry ruling), consistent with Malik (Muwatta). The Dar al-Ifta press item (youm7, 2024-11-14, secondary) says a broken piece loses the exemption, without discussing repair intent: silent, not a contradiction. The product needs an explicit "intent to repair" answer from the user; undecided means no amount.
Not found: a primary Dar al-Ifta page on repair intent. Fetched and checked: Dar al-Ifta 22484 (2025-12-28, adornment exempt, savings/investment zakatable, no broken-jewelry discussion).

## Hijri day 30

Design handling, not a fatwa scope: the engine already returns "blocked, no amount" when the user's Hijri day does not exist in a year. Searched IslamWeb 310993, 40803 and calculators: they say the due day is the same Hijri day and month; none addresses a missing day 30. Stays a documented design limitation.
