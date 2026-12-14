import { SECTIONS, type Section } from "@/lib/types";

const STOP = new Set([
  "tinned",
  "canned",
  "fresh",
  "large",
  "small",
  "medium",
  "chopped",
  "diced",
  "sliced",
  "grated",
  "shredded",
  "optional",
  "raw",
  "boneless",
  "skinless",
  "organic",
  "roughly",
  "finely",
  "dried",
  "ground",
  "pack",
  "packet",
]);

const ALIAS: Record<string, string> = {
  "minced beef": "beef mince",
  "beef mince": "beef mince",
  mince: "beef mince",
  "bell pepper": "pepper",
  "red pepper": "pepper",
  "yellow pepper": "pepper",
  "orange pepper": "pepper",
  "green pepper": "pepper",
  zucchini: "courgette",
  cilantro: "coriander",
  scallion: "spring onion",
  "green onion": "spring onion",
  yogurt: "yoghurt",
  "turkey mince": "turkey mince",
  "kids fruit": "fruit for the kids",
  "fruit for kids": "fruit for the kids",
  "children fruit": "fruit for the kids",
  "childrens fruit": "fruit for the kids",
};

const UNIT_ALIAS: Record<string, string> = {
  g: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilo: "kg",
  kilos: "kg",
  kilogram: "kg",
  kilograms: "kg",
  ml: "ml",
  millilitre: "ml",
  millilitres: "ml",
  milliliter: "ml",
  milliliters: "ml",
  l: "l",
  litre: "l",
  litres: "l",
  liter: "l",
  liters: "l",
  tbsp: "tbsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  tsp: "tsp",
  teaspoon: "tsp",
  teaspoons: "tsp",
  clove: "clove",
  cloves: "clove",
  pack: "pack",
  packs: "pack",
  packet: "pack",
  packets: "pack",
  loaf: "loaf",
  loaves: "loaf",
  bag: "bag",
  bags: "bag",
  tin: "tin",
  tins: "tin",
  can: "tin",
  cans: "tin",
  piece: "piece",
  pieces: "piece",
  bunch: "bunch",
  bunches: "bunch",
  slice: "slice",
  slices: "slice",
};

const SMALL_WORDS = new Set(["and", "or", "of", "for", "the", "with", "a"]);

const PANTRY_HINT =
  /\b(black pepper|peppercorn|stock cube|stock|bouillon|sauce|oil|puree|purée|paste|powder|seasoning|spice)\b/;

const SECTION_RULES: Array<{ section: Section; words: string[] }> = [
  {
    section: "Household",
    words: [
      "nappy",
      "diaper",
      "toilet paper",
      "toilet roll",
      "kitchen roll",
      "washing",
      "soap",
      "shampoo",
      "toothpaste",
      "bin bag",
      "detergent",
      "sponge",
      "foil",
      "cling film",
      "dishwasher",
      "wipes",
    ],
  },
  {
    section: "Bakery",
    words: ["bread", "roll", "wrap", "pitta", "pita", "bagel", "bun", "tortilla", "naan", "baguette"],
  },
  {
    section: "Dairy & eggs",
    words: [
      "milk",
      "butter",
      "cheese",
      "yoghurt",
      "yogurt",
      "egg",
      "cream",
      "mozzarella",
      "parmesan",
      "cheddar",
      "ricotta",
      "feta",
    ],
  },
  {
    section: "Meat & fish",
    words: [
      "chicken",
      "beef",
      "mince",
      "pork",
      "lamb",
      "turkey",
      "fish",
      "salmon",
      "cod",
      "haddock",
      "tuna",
      "prawn",
      "sausage",
      "bacon",
      "ham",
    ],
  },
  {
    section: "Frozen",
    words: ["frozen", "ice cream"],
  },
  {
    section: "Produce",
    words: [
      "apple",
      "banana",
      "spinach",
      "tomato",
      "onion",
      "carrot",
      "sweet potato",
      "potato",
      "pepper",
      "courgette",
      "broccoli",
      "cauliflower",
      "lettuce",
      "cucumber",
      "lemon",
      "lime",
      "garlic",
      "ginger",
      "parsley",
      "coriander",
      "fruit",
      "berry",
      "grape",
      "orange",
      "avocado",
      "mushroom",
      "celery",
      "leek",
      "cabbage",
      "kale",
      "aubergine",
      "sweetcorn",
      "pea",
      "green bean",
      "spring onion",
      "salad",
    ],
  },
  {
    section: "Pantry",
    words: [
      "pasta",
      "spaghetti",
      "penne",
      "macaroni",
      "lasagne",
      "rice",
      "flour",
      "chickpea",
      "lentil",
      "bean",
      "passata",
      "pesto",
      "breadcrumb",
      "coconut milk",
      "honey",
      "vinegar",
      "soy",
      "oat",
      "mustard",
      "ketchup",
      "mayonnaise",
      "wrap",
    ],
  },
];

export function singularize(word: string): string {
  if (word.length <= 3) return word;
  if (["couscous", "asparagus", "hummus", "molasses"].includes(word)) return word;
  if (word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.endsWith("oes")) return word.slice(0, -2);
  if (word.endsWith("ves")) return word.slice(0, -3) + "f";
  if (word.endsWith("ses") && !word.endsWith("sses")) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us") && !word.endsWith("is")) {
    return word.slice(0, -1);
  }
  return word;
}

export function canonicalName(input: string): string {
  let s = input.toLowerCase();
  s = s.replace(/\([^)]*\)/g, " ");
  s = s.replace(/&/g, " and ");
  s = s.replace(/[^a-z0-9\s]/g, " ");
  const words = s
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => !STOP.has(word))
    .map(singularize);
  const phrase = words.join(" ").trim();
  return ALIAS[phrase] ?? phrase;
}

export function canonicalUnit(input: string | null | undefined): string | null {
  if (!input) return null;
  const cleaned = input.toLowerCase().trim().replace(/\.$/, "");
  if (!cleaned || cleaned === "item" || cleaned === "items" || cleaned === "x" || cleaned === "pc" || cleaned === "pcs") {
    return null;
  }
  return UNIT_ALIAS[cleaned] ?? cleaned;
}

const BLANK_COUNT = new Set(["", "piece", "pieces", "pc", "pcs", "item", "items", "x"]);

/** Tinned goods counted as "piece" become tins, so "4 piece tinned tuna" merges with "2 tins tuna". */
export function unitForIngredient(name: string, unit: string | null | undefined): string | null {
  const cleaned = (unit ?? "").toLowerCase().trim().replace(/\.$/, "");
  if (/\b(tinned|canned)\b/i.test(name) && BLANK_COUNT.has(cleaned)) return "tin";
  if (cleaned === "piece" || cleaned === "pieces") return "piece";
  return canonicalUnit(unit);
}

/** Piece is a count with no real unit, so it shares a list line with "2 onions". Tins stay tins. */
export function shoppingUnit(name: string, unit: string | null | undefined): string | null {
  const measured = unitForIngredient(name, unit);
  return measured === "piece" ? null : measured;
}

export function tidyIngredientName(name: string, unit: string | null): string {
  const trimmed = name.replace(/\s+/g, " ").trim();
  if (unit === "tin") return trimmed.replace(/^(tinned|canned)\s+/i, "").trim() || trimmed;
  return trimmed;
}

export function toBase(
  quantity: number | null,
  unit: string | null,
): { quantity: number | null; unit: string | null } {
  if (quantity == null) return { quantity: null, unit };
  if (unit === "kg") return { quantity: quantity * 1000, unit: "g" };
  if (unit === "l") return { quantity: quantity * 1000, unit: "ml" };
  return { quantity, unit };
}

export function itemKey(name: string, unit: string | null | undefined): string {
  const mergeUnit = shoppingUnit(name, unit);
  const base = toBase(1, mergeUnit);
  return `${canonicalName(name)}|${base.unit ?? ""}`;
}

const SECTION_SLUGS: Record<string, Section> = {
  produce: "Produce",
  bakery: "Bakery",
  "dairy-eggs": "Dairy & eggs",
  "dairy & eggs": "Dairy & eggs",
  dairy: "Dairy & eggs",
  "meat-fish": "Meat & fish",
  "meat & fish": "Meat & fish",
  meat: "Meat & fish",
  pantry: "Pantry",
  frozen: "Frozen",
  household: "Household",
  other: "Other",
};

export function normalizeSection(input: string | null | undefined): Section | null {
  if (!input) return null;
  const key = input.trim().toLowerCase();
  return SECTION_SLUGS[key] ?? SECTIONS.find((section) => section.toLowerCase() === key) ?? null;
}

export function inferSection(name: string, explicit?: string | null): Section {
  const given = normalizeSection(explicit);
  if (given) return given;
  const n = canonicalName(name);
  if (n.includes("frozen") || n.includes("ice cream")) return "Frozen";
  if (PANTRY_HINT.test(n)) return "Pantry";
  for (const rule of SECTION_RULES) {
    for (const word of rule.words) {
      if (n.includes(word)) return rule.section;
    }
  }
  return "Other";
}

export function niceName(name: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim();
  if (!trimmed) return trimmed;
  if (trimmed !== trimmed.toLowerCase()) return trimmed;
  return trimmed
    .split(" ")
    .map((word, index) => {
      if (index > 0 && SMALL_WORDS.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

const SAME_PLURAL = new Set(["celery", "broccoli", "spinach", "asparagus", "lettuce", "cabbage", "corn", "rice", "bread"]);

export function pluralizeWord(word: string): string {
  const lower = word.toLowerCase();
  if (SAME_PLURAL.has(lower) || lower.endsWith("s")) return word;
  if (lower === "potato" || lower === "tomato") return `${word}es`;
  if (lower.endsWith("y") && !/[aeiou]y$/i.test(lower)) return `${word.slice(0, -1)}ies`;
  if (/(ch|sh|x|z)$/i.test(lower)) return `${word}es`;
  return `${word}s`;
}

export function displayName(name: string, quantity: number | null, unit: string | null): string {
  const nice = niceName(name);
  if (unit == null && quantity != null && quantity > 1) {
    const parts = nice.split(" ");
    parts[parts.length - 1] = pluralizeWord(parts[parts.length - 1] ?? nice);
    return parts.join(" ");
  }
  return nice;
}

const COUNT_UNITS = new Set(["clove", "slice", "pack", "tin", "bag", "loaf", "bunch"]);

export function scaleQuantity(quantity: number | null, multiplier: number, unit: string | null): number | null {
  if (quantity == null) return null;
  const scaled = quantity * multiplier;
  if (unit == null || COUNT_UNITS.has(unit)) return Math.max(1, Math.round(scaled));
  if (unit === "g" || unit === "ml") {
    if (scaled >= 100) return Math.round(scaled / 10) * 10;
    if (scaled >= 30) return Math.round(scaled / 5) * 5;
    return Math.round(scaled);
  }
  return Math.round(scaled * 4) / 4;
}

export function prettifyQuantity(
  baseQuantity: number | null,
  baseUnit: string | null,
): { quantity: number | null; unit: string | null } {
  if (baseQuantity == null) return { quantity: null, unit: baseUnit };
  let quantity = baseQuantity;
  let unit = baseUnit;
  if (unit === "g" && quantity >= 1000) {
    quantity = quantity / 1000;
    unit = "kg";
  } else if (unit === "ml" && quantity >= 1000) {
    quantity = quantity / 1000;
    unit = "l";
  }
  if (unit === "kg" || unit === "l") quantity = Math.round(quantity * 100) / 100;
  else if (unit === "g" || unit === "ml") quantity = quantity >= 100 ? Math.round(quantity / 5) * 5 : Math.round(quantity);
  else if (quantity >= 10) quantity = Math.round(quantity);
  else quantity = Math.round(quantity * 4) / 4;
  return { quantity, unit };
}

export function formatQuantity(quantity: number | null, unit: string | null): string {
  if (quantity == null) return "";
  const number = Number.isInteger(quantity) ? String(quantity) : String(Math.round(quantity * 100) / 100);
  if (!unit) return number;
  if (unit === "l") return `${number} L`;
  if (unit === "g" || unit === "kg" || unit === "ml") return `${number} ${unit}`;
  if (quantity === 1) return `${number} ${unit}`;
  if (unit === "loaf") return `${number} loaves`;
  return `${number} ${unit}s`;
}

const QUICK_UNIT =
  "kg|g|ml|l|tbsp|tsp|packs?|packets?|loaves|loaf|bags?|tins?|cans?|cloves?|bunches|bunch";

export function parseQuickAdd(text: string): { name: string; quantity: number | null; unit: string | null } {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed) return { name: "", quantity: null, unit: null };
  const match = trimmed.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(${QUICK_UNIT})?\\s+(.+)$`, "i"));
  if (!match) return { name: trimmed, quantity: null, unit: null };
  const quantity = Number(match[1].replace(",", "."));
  const unit = canonicalUnit(match[2]);
  const name = match[3].trim();
  if (!name || !Number.isFinite(quantity) || quantity <= 0) return { name: trimmed, quantity: null, unit: null };
  return { name, quantity, unit };
}
