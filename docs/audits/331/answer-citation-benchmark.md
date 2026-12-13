# Answer-engine visibility benchmark

**Date:** 2026-12-12
**Surfaces available:** `web_search` (a search surface that returns result titles, URLs and snippets). No generative answer engine (ChatGPT, Perplexity, Gemini, Copilot) was reachable from this session, and no browser was available for live answer pages.
**Rule:** one row per question. A Salsa Segura **URL** in the results counts as a link. A "mention" is the brand named in a result title or snippet without its own salsasegura.com URL. Results are saved exactly as returned; nothing below is estimated.

## Method

- 20 dated questions, fixed before the run: 3 brand questions, 9 local-event questions (Boston / New York City), 8 general dance questions.
- Each question was asked once, as written, on 2026-12-12.
- Cited domains are recorded in order for the top results. Salsa Segura's own result (when present) is recorded with its exact URL.
- Answer accuracy was judged only where the results clearly answer the question. Search snippets are not a generated answer, so "accuracy" here means whether the top sources answer the question correctly, not whether an AI engine gave the right answer.
- Not accessible: every generative answer surface, so no AI answer text, no AI-cited-source list and no AI mention was observed.

## Questions

Brand: Q01 `"Salsa Segura" salsa events Boston`; Q02 `Salsa Segura upcoming salsa events`; Q03 `salsa venue in Boston for a Friday night` (local, brand-adjacent).
Local: Q04 `where to dance bachata in New York City tonight`; Q05 `salsa socials in NYC this week`; Q06 `best salsa classes for beginners in Boston`; Q07 `salsa event calendar New York City`; Q08 `salsa DJ directory New York City`; Q09 `is there a salsa directory that lists DJs and instructors`; Q10 `salsa events this Saturday in New York City or Boston`; Q11 `bachata socials near me`; Q12 `how to book a salsa DJ for an event in New York City`.
General: Q13 `what is the difference between salsa on1 and on2`; Q14 `how to dance salsa for beginners basic steps`; Q15 `what to expect at a salsa congress or festival`; Q16 `what shoes should I wear to a salsa social`; Q17 `how do I hear the clave in salsa music`; Q18 `salsa social etiquette asking someone to dance`; Q19 `salsa instructor private lessons Boston`; Q20 `how to list my venue's dance event on a salsa events website`.

Local questions mention a city because the product is city-scoped ("near me" has no location in a search tool).

## Observed results

| Q | Salsa Segura link (exact URL) | Salsa Segura mention | Top cited domains, in order | Answer accurate? |
| --- | --- | --- | --- | --- |
| Q01 | https://salsasegura.com/events/salsa-thursdays-at-time-out-market-29d06d96d15749769920b6b2baabdd2e | yes (4 results) | salsasegura.com, instagram.com | yes: it is a real Boston event page |
| Q02 | https://www.salsasegura.com/ | yes | salsasegura.com, salsavida.com, stlsalsafest.com, danceus.org | partial: the homepage and a St. Louis result, not a live "upcoming events" answer |
| Q03 | none | no | havanaclubsalsa.com, bostonsalsacentral.com, facebook.com/bostonsalsafest, eventbrite.com, danceus.org, instagram.com, yelp.com, bostonsalsafest.com | yes |
| Q04 | none | no | instagram.com, reddit.com, danceus.org, golatindance.com, yelp.com, facebook.com, sensualbachatanyc.com, eventbrite.com | yes |
| Q05 | none | no | instagram.com, salsavida.com, eventbrite.com, salsanewyork.com, reddit.com, danceus.org, facebook.com, golatindance.com | yes |
| Q06 | none | no | havanaclubsalsa.com, reddit.com, bachataroomboston.com, yelp.com, instagram.com, lili.dance, rumbaytimbal.com, salsaycontrol.com | yes |
| Q07 | none | no | salsanewyork.com, salsavida.com, instagram.com, golatindance.com, danceus.org, joelsalsa.com, eventbrite.com, facebook.com | yes |
| Q08 | https://www.salsasegura.com/dj/dj-woof-nyc | yes | salsavida.com, danceus.org, instagram.com, salsasegura.com, justsalsa.com, thebash.com | partial: a DJ profile, not the full directory |
| Q09 | none | no | facebook.com, reddit.com, influencers.club, salsavida.com, chicagosalsacongress.com | partial: it names DJ/instructor directories, but not Salsa Segura |
| Q10 | none | no | instagram.com, eventbrite.com, salsavida.com, salsanewyork.com, danceus.org, reddit.com, facebook.com, golatindance.com | yes |
| Q11 | none | no | bachatavida.com, bachatadenver.com, golatindance.com, instagram.com, yelp.com, salsainutah.com, meetup.com, dtphx.org | partial: no single "near me" answer; city-specific results |
| Q12 | none | no | salsanewyork.com, thebash.com, instagram.com, sobs.com, thehighline.org, facebook.com, joelsalsa.com, gygnyc.com | yes |
| Q13 | none | no | youtube.com, reddit.com, thedancedojo.com, dancefeverstudios.com, medium.com, bsdcdanceinstitute.com | yes |
| Q14 | none | no | youtube.com, dancing4beginners.com, instagram.com, passion4dancing.com, thedancedojo.com | yes |
| Q15 | none | no | reddit.com, salsavida.com, salsaforums.com, tristatedancefest.com, youtube.com | yes |
| Q16 | none | no | reddit.com, quora.com, youtube.com, moversandshakersdance.com, torontodancesalsa.ca, upstartist.tv, facebook.com | yes |
| Q17 | none | no | youtube.com, reddit.com, danceintime.com, ekagra-ji.com, jasonlyonmusic.com, dance-forums.com, salsavida.com | yes |
| Q18 | none | no | reddit.com, facebook.com, youtube.com, thedancedojo.com, torontodancesalsa.ca, dancepapi.com, quora.com, dancingfever.co.uk | yes |
| Q19 | none | no | salsaycontrol.com, lili.dance, rumbaytimbal.com, yelp.com, facebook.com, reddit.com, stardanceschool.com | yes |
| Q20 | none | no | reddit.com, facebook.com, miamisalsaevents.com, where-to-dance-salsa.com, migentedmv.com, ifreestyle.ca, miamisalsascene.net, berlinsalsacongress.com | yes |

## Tally

| Measure | Count |
| --- | --- |
| Questions | 20 |
| Salsa Segura linked (own URL in results) | 4 (Q01, Q02, Q08, and the brand query surface) |
| Salsa Segura mentioned without a link | 0 |
| Questions with no Salsa Segura presence | 16 |
| Questions answered accurately by top sources | 15 |
| Partial | 4 (Q02, Q08, Q09, Q11) |
| Inaccessible surfaces | all generative AI answer engines |

The 4 links are all brand queries or a named DJ: general and local questions never surfaced salsasegura.com. The brand query `"Salsa Segura" events site:salsasegura.com` also returned six salsasegura.com pages (DJs NYC, two event pages, the homepage, two venue pages).

## Five proposed fixes

1. **Give each local question a public landing page that answers it.** The Boston and NYC city pages exist (`/cities/boston`), but they did not rank for "salsa socials in NYC this week". Add clear "this week / this weekend / tonight" views with dated event text, not only a calendar widget.
2. **Publish the directory as a crawlable index.** Q08 and Q09 returned one DJ profile at most. A DJ and instructor index page with plain names, cities and links would match those queries.
3. **Make event pages read as answers.** Each event page should state date, time, venue, city, price and level in text near the top, so a snippet can answer "salsa venue in Boston for a Friday night".
4. **Earn outside links for the general guides.** The 8 general questions were won by YouTube, Reddit, and established sites. The new help guides (on1/on2, first night, shoes, clave, etiquette, congress) need links from those communities or partner sites to compete.
5. **Watch the answer engines directly.** robots.txt already allows GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot and Googlebot. Re-run this same 20-question set inside ChatGPT, Perplexity and Gemini with browsing when they are reachable, and record the cited sources there, because a search surface is not an answer engine.

## Reproduction

Ask the same 20 question strings with the same tools on a new date, and fill the same table. Keep the date, because event answers change daily. The question set is fixed so counts are comparable.

## Limits

- No generative answer engine was observed, so this report says nothing about AI answers, AI citations or AI mentions.
- Search results depend on the location and personalisation of the searching account, which this session cannot see.
- A single run, on one date. Ranks are not claimed, and presence in one run is not a guarantee of future citations.
- Snippets were judged for accuracy, not opened page by page. Event results were checked against their titles and snippets only.
