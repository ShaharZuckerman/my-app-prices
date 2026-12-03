# Guide for reviewing rounds (one session or many at once)

You check product names from Israeli supermarket price files, 200 a round, and say
for each one where it sits in an Israeli store: one aisle from ../framework.json.
The app shows the user's list grouped by these aisles, so "where would I walk to pick
this up" is the question, not "what is it". Quality matters more than speed: read
every name yourself. Never decide with a script, a word list or a pattern match.

## Tools (run from categories/reviewed)
- `node round.mjs show N`: round N's names: `index  aisle-now  name`.
- `node round.mjs save N`: your answers on stdin (a heredoc), one per line:
  - `index aisle` for a name in the WRONG aisle now (the new aisle id);
  - `index ? short why` when you truly can't tell (see below);
  - leave out every name that is already right. An empty input means all are right.
  It checks the aisle ids; saving again replaces the round's answers.
- `node past.mjs word [word...]` (`--part` to match inside words, e.g. with Hebrew
  prefixes; `--all` for every match): what earlier rounds decided for similar names.
  Use it whenever you're not sure how a kind of product was placed before: being
  consistent with earlier rounds is part of being right.
- Don't run git, and don't change any other file.

## The aisles (id: Hebrew name)
produce: vegetables (ירקות), fruit (פירות), herbs-mushrooms (עשבי תיבול ופטריות)
bakery: bread (לחם, פיתות וחלות), rolls (לחמניות), cakes-pastries (עוגות ומאפים)
meat-fish: butcher (קצבייה), fish-counter (דגים טריים)
deli-meats: meat-counter (דלפק נקניקים ודגים מעושנים)
deli-cheeses: cheese-counter (דלפק גבינות), olives-salads (זיתים וסלטים במשקל)
dairy: milk-cream, yogurts-desserts, soft-cheese (קוטג' וגבינות רכות), yellow-cheese (ארוזות), butter, plant-milks, eggs
chilled: hummus-salads, tofu-vegan, fresh-pasta-meals (פסטה טרייה ומנות מוכנות), packaged-cold-cuts (נקניקים ארוזים)
frozen: frozen-veg-fruit, frozen-meat-fish, frozen-meals (מאפים ומנות קפואים), ice-cream
pantry: rice-pasta-grains, legumes, canned, oils-vinegar, sauces, cereals, spreads (ממרחים, ריבות ודבש)
spices: spices (תבלינים ומלח)
baking: flour-sugar, baking (מוצרי אפייה)
savory-snacks: salty-snacks, nuts-dried-fruit (פיצוחים ופירות יבשים)
sweets-hot-drinks: chocolate-candy, cookies, coffee-tea (קפה, תה ושוקו)
drinks: water, soft-drinks (משקאות קלים ומיצים)
alcohol: wine, beer-spirits
cleaning: laundry, dishwashing, home-cleaners, cleaning-tools (מגבים, מטאטאים וספוגים)
paper: toilet-paper (נייר טואלט וממחטות), paper-towels, disposable-tableware, garbage-bags
personal-care: hair, body-soap, dental, deodorant, skincare-cosmetics, hygiene
baby: baby-food (תמ"ל ומזון תינוקות), diapers-wipes, baby-care
pets: pet-food, pet-care (חול וטיפוח)
home-kitchen: foil-wrap, batteries-bulbs (סוללות וחשמל), tableware-cookware, candles, home-textiles
other: clothing, toys-stationery, party-seasonal, flowers-plants, other

## How to decide
- A store area, not what the product "is": pesto spread is with the refrigerated
  salads (hummus-salads); packed cheese in dairy, but by weight at the cheese counter.
- `W ` at the start = sold by weight, so usually at a counter or loose: cheeses →
  cheese-counter; sausages, pastrami, smoked fish → meat-counter; olives, pickles,
  salads by weight → olives-salads; fresh meat/chicken → butcher; fresh fish →
  fish-counter; loose produce → vegetables/fruit; loose nuts, seeds, dried fruit →
  nuts-dried-fruit. Packaged versions go to their packaged aisles (yellow-cheese,
  packaged-cold-cuts, frozen-meat-fish when frozen, ...).
- Frozen goods go to frozen aisles (קפוא, frozen brands like סנפרוסט, מאסטר שף...).
- Brand names you know help: use them (e.g. גלית = ice cream bars, האגיס = diapers).
- Pharmacy and drugstore items: the personal-care aisles (hygiene for pads, plasters,
  condoms, first aid, vitamins if in a drugstore name...), skincare-cosmetics for makeup and creams.
- `?` only when you really can't tell, with a short reason in the same words as
  before: `not a product` (deposits, payment lines, test items, supplier names,
  promotions), `unclear product`, `pharmacy item, unclear what`, or a short
  specific doubt ("pancakes: frozen or fresh"). Don't use it to skip work.
- The aisles are fixed: never invent one.

## A round, step by step
1. `node round.mjs show N`
2. Go down all 200 names; for each, is the aisle now right? Check `past.mjs` when
   unsure how a kind of product was placed before.
3. `node round.mjs save N <<'EOF'` with the changes and the `?` lines, then `EOF`.
4. Check the output says it saved. A `not in round` / `no such aisle` / `already
   there` error means fix that line and save the whole round again.
