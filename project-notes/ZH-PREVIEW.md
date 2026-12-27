# Simplified Chinese for preview

This work targets `preview` only. Stable `0.34.1` comes first, followed by
the pinned Trunk `0.36-a0` build. Forks can reuse matching translations, but
are outside the initial target. Unknown strings should remain in English.

`apps/orbrun/src/i18n` translates at the point of display. Keep original
strings in the game model and parse controls before translating. Do not pass
RC files, text input, chat, player names, or unidentified-item metadata through
translation. The homepage language control reloads from the original data.

## Measuring progress

The monster-detail audit uses both pinned engines' `database/montitle.txt`
and `descript/{monsters,monstatus,quotes}.txt`. Set `I18N_MONSTER_SOURCE_DIR`
to their common parent and run `npm test -- i18n-catalogue describe-popup`.
It checks 86/88 titles, 724/743 description records (scripts excluded from
the translation assertion), 140/145 status entries and 221/223 relevant quote
records, including database aliases. Real Maggie and Nessos popup captures
exercise shared combat rows and status/colour rendering. This does not measure
coverage of generated ghost/demon prose or every live combat message.

Run `I18N_AUDIT=1 npm test -- i18n-replay-audit` (PowerShell:
`$env:I18N_AUDIT='1'; npm test -- i18n-replay-audit`). The audit counts distinct
visible game-message strings in the bundled clips, not all game text. A hit
requires a changed output containing Han characters; that does not verify
translation quality. The first run measured **2,651 / 4,575 (57.9%)** across
37 clips and five builds. These builds are not the current engine pins.

The skills, targeting/confirmation, history and combat/exploration passes
raised the observed message hit rate to **4,575 / 4,575 (100%)**, with no
misses in these clips. The 81 hits with Latin words were reviewed: the Latin
text is from key labels, names, unidentified scroll labels or item inscriptions.
This is not pin-specific release coverage. Set
`I18N_MISSES_OUT` for a JSON list of misses and
`I18N_MIXED_OUT` for a review queue of source/output pairs with Latin words.
The latter includes legitimate keyboard labels, generated names and scroll
labels. The audit also prints channel breakdowns. Both pinned `mpr.h` files
agree on the channel numbering, and
both `message.cc` files distinguish normal history (starts at the end) from
the startup log (titled, not flagged to start at the end).

Run the existing offline browser workflow with `OFFLINE_TEST_ZH=1` to
exercise installation, basic skills and history display, and save/resume
using Chinese selectors. Its ordinary mode explicitly uses English. With
the pinned hosted engine binaries staged and checksums verified, these
checks passed in desktop Chromium and in a 390px touch viewport for both
engines and both languages. The expanded eight-case matrix also set a
training target to 8.0 on a Human Hunter, checked seed and key help text in
message history, opened look-around help, and confirmed save-and-exit. It
entered shortbow targeting, checked the help text, verified Esc returned to
command mode without advancing a turn, then fired and checked the resulting
message in history. A follow-up run on both pins in both languages at 390px also
switched the home page language in both directions, checked the readied action
in the HUD, declined the dungeon exit warning without spending a turn, and
verified Home, End and PageDown against real message history, with the test
viewport constrained to make the short session overflow. A separate Chromium
pass tapped the Chinese “No” chip on both pins in touch emulation and verified
that the prompt closed without advancing a turn. The English desktop flow
verified the default Enter response. A Human Conjurer in the second profile
also exercised Magic Dart on both pins in Chinese at 390px and on Trunk in
English on desktop: normal casting rejected an empty view, forced casting
entered targeting with the directional help, Esc spent no turn, and aiming
away from the player and confirming spent a turn. Physical touch devices,
controllers, and other targeting and confirmation branches still need verification.
`OFFLINE_TEST_CHANNEL=trunk`
selects Trunk on Chromium; `OFFLINE_TEST_NARROW=1` sets that narrow viewport.
Neither mode by itself audits the full skills, targeting, history or gameplay
message corpus. The two pin source trees contain 3,714 and 3,791 direct
message-emitter call-site matches respectively; those raw counts include
non-translatable branches and omit other output paths, so they are not a
coverage denominator. The eligible pin-specific message inventory remains open.
For a bounded check, set `I18N_GAMEPLAY_SOURCE_DIR` to an extracted engine
source directory and run `npm test -- i18n-replay-audit`. Nine core combat
and travel files contain 157/157 translated literal messages in Stable and
164/164 in Trunk after excluding diagnostics and format strings. Set
`I18N_GAMEPLAY_MISSES_OUT` to export misses with their source filenames.
Source review of both pins also added look-around pickup variants, self-target
and fizzle confirmations, and skill help; Trunk additionally has a distinct
base-skill target prompt. The new variants have unit coverage for the control
boundary but have not all been exercised in a real game.

### Pinned description catalogues

| Description catalogue | Stable `1eebc1a289` | Trunk `5324288027` |
| --- | ---: | ---: |
| God sections | 82/82 | 82/82 |
| Items (including ordinary weapons) | 306/306 | 320/320 |
| Fixed artefacts | 123/123 | 137/137 |
| Spells | 402/402 | 411/411 |

These counts require both a Chinese title and a Chinese description hit, not
full translation of every dynamic stat, status, prompt or variant. For each
pin, copy its `crawl-ref/source/dat/descript/{gods,items,unrand,spells}.txt`
into a directory and point `I18N_SOURCE_DIR` at it before running
`npm test -- i18n-catalogue`. The audit excludes tagged legacy descriptions.
With `I18N_AUDIT=1`, the test additionally reports bundled mutation data and
settings copy: 240/240 mutation name rows and 237/237 sampled detail rows
hit in the imported corpus. Set `I18N_MUTATION_HEADER` to the pin's
`mutation-data.h` to check these distinct, nonempty source rows. The audit
includes conditional entries present in the header and does not measure
details assembled by the engine at runtime.

| Mutation text from the header | Stable | Trunk |
| --- | ---: | ---: |
| Names | 213/213 | 218/218 |
| Current effects | 373/373 | 378/378 |
| Gain messages | 297/297 | 303/303 |
| Loss messages | 220/220 | 222/222 |
| Future-level effects | 5/5 | 5/5 |

Before claiming the ~97% target, inventory eligible strings/templates by
surface for both engine pins. Include new game, inventory, skills/CRT,
targeting, confirmation prompts, log history, controls, and offline setup.
Report each surface separately and manually check common flows, colour,
keyboard/controller operation, search, and offline save/resume in both languages.
