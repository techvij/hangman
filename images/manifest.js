// Local image manifest.
//
// Drop image files into images/<category>/<word-slug>/ and add the filename
// to that word's array below. The game randomly picks one of the listed files
// per round. Files with paths that don't actually exist are silently skipped
// and the game falls back to a Wikipedia thumbnail, then to the emoji.
//
// Example:
//   'animals/panda': ['baby.jpg', 'eating-bamboo.jpg']

const LOCAL_IMAGES = {
  // ── Cities ─────────────────────────────────
  'cities/tokyo':       [],
  'cities/seoul':       [],
  'cities/hanoi':       [],
  'cities/osaka':       [],
  'cities/lhasa':       [],
  'cities/mumbai':      [],
  'cities/bangkok':     [],
  'cities/manila':      [],
  'cities/beijing':     [],
  'cities/jakarta':     [],
  'cities/karachi':     [],
  'cities/shanghai':    [],
  'cities/chennai':     [],
  'cities/taipei':      [],
  'cities/singapore':   [],
  'cities/kathmandu':   [],
  'cities/ulaanbaatar': [],
  'cities/pyongyang':   [],
  'cities/hyderabad':   [],
  'cities/phnom-penh':  [],

  // ── Sports ─────────────────────────────────
  'sports/sumo':         [],
  'sports/judo':         [],
  'sports/wushu':        [],
  'sports/kendo':        [],
  'sports/polo':         [],
  'sports/karate':       [],
  'sports/kabaddi':      [],
  'sports/cricket':      [],
  'sports/kungfu':       [],
  'sports/aikido':       [],
  'sports/hapkido':      [],
  'sports/taekwondo':    [],
  'sports/sepak-takraw': [],
  'sports/pencak-silat': [],

  // ── Animals ────────────────────────────────
  'animals/yak':           [],
  'animals/panda':         [],
  'animals/cobra':         [],
  'animals/tapir':         [],
  'animals/tiger':         [],
  'animals/macaque':       [],
  'animals/komodo':        [],
  'animals/dugong':        [],
  'animals/gibbon':        [],
  'animals/pangolin':      [],
  'animals/orangutan':     [],
  'animals/snow-leopard':  [],
  'animals/bengal-tiger':  [],
  'animals/komodo-dragon': [],

  // ── Foods ──────────────────────────────────
  'foods/pho':           [],
  'foods/sushi':         [],
  'foods/ramen':         [],
  'foods/momo':          [],
  'foods/satay':         [],
  'foods/naan':          [],
  'foods/kimchi':        [],
  'foods/dimsum':        [],
  'foods/biryani':       [],
  'foods/tempura':       [],
  'foods/pad-thai':      [],
  'foods/bibimbap':      [],
  'foods/bulgogi':       [],
  'foods/okonomiyaki':   [],
  'foods/tom-yum-soup':  [],
  'foods/spring-rolls':  [],
  'foods/beef-rendang':  [],
  'foods/fried-rice':    []
};
