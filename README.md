# Lightning Plumbers

Concept website for **Lightning Plumbers**, open 24/7 in Somerset West, Strand and Gordon's Bay. Built by Coppice. Preview only: not launched, and hidden from search engines.

Live preview: https://shandre04.github.io/lightning-plumbers-preview/

## Pages

| Page | File | What a visitor can do there |
|---|---|---|
| Home | `index.html` | Scroll through a short drawn film, from a burst geyser to hot water again, then pick a problem |
| Burst geysers | `burst-geysers.html` | Tap what the geyser is doing and see what to do first |
| Pipes and leaks | `burst-pipes-and-leaks.html` | Test for a hidden leak with the water meter |
| Blocked drains | `blocked-drains.html` | See where the blockage probably is |
| Plumbing COC | `plumbing-coc.html` | Walk the house with seven checks |
| Bathrooms and kitchens | `bathrooms-and-kitchens.html` | Plan a renovation and send it |
| Maintenance | `plumbing-maintenance.html` | Tap a list of small jobs and send it as one WhatsApp |

## Making changes

Plain HTML, CSS and JavaScript, with nothing to install.

- **Home page:** edit `index.html`.
- **Service pages:** edit `_build/pages.cjs`, then run `node _build/pages.cjs`. It writes all six pages, so changes made straight in those files get lost. It also takes the logo and the geyser drawing from `index.html`.
- **Styles:** `styles.css` for the whole site, `service.css` for the service pages.
- **Behaviour:** `main.js` for the whole site, `service.js` for the tools on the service pages.
- **The opening film:** the `opening` folder. `film.js` is the story, `house.js` the house, crew and bakkie, `world.js` the water and the mountain, `words.js` the text and `opening.js` the scrolling. To make a part slower or faster, change `PACE` in `opening.js`; its total has to match the height of `.opening` in `opening.css`. Add `?film` to the address to see it again.

A few rules the design keeps to:

- The bright green button is only for calling.
- Real photos of the team and their jobs, never stock.
- Example times and messages are labelled as examples.

## Run it on your computer

```
npx http-server -p 4390 -c-1
```

Then open http://localhost:4390. Opening the files by double-clicking won't play the opening film.

## Putting changes online

A push to `main` updates the live preview within a minute or two. Pull first, so nobody's work gets overwritten.

## Before it can launch

- The client signs off all the plumbing and safety advice, the areas and the business facts.
- Permission for the photos.
- A privacy page, if forms or visitor tracking are added.
- Remove the "Concept" bar and the `noindex` tag from every page.
