export type MealSlot = "Breakfast" | "Snack" | "Lunch" | "Dinner";

export interface MealTemplate {
  id: string;
  slot: MealSlot;
  title: string;
  items: string[];
  groceryItems: string[];
  regionTag: "global" | "indian";
  dietaryTags: string[]; // omnivore | vegetarian | vegan | eggetarian | pescatarian
  allergenTags: string[]; // dairy | nuts | fish | gluten | soy | eggs | sesame
  caloriesEst: number;
  proteinGramsEst: number;
  carbsGramsEst: number;
  fatGramsEst: number;
  fibreGramsEst: number;
  sourceNote: string;
}

export interface FoodCatalogItem {
  id: string;
  name: string;
  category: MealSlot;
  regionTag: "global" | "indian";
  servingSize: string;
  caloriesEst: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  dietaryTags: string[];
  allergenTags: string[];
  sourceLabel: string;
}

export const MEAL_TEMPLATES: MealTemplate[] = [
  // Breakfast
  {
    id: "bf-oatmeal-protein",
    slot: "Breakfast",
    title: "Oatmeal, Protein & Skim Milk",
    items: [
      "Bowl of Oatmeal w/ One Scoop Protein Powder",
      "Omega-3 rich source (flax/chia or supplement if cleared)",
      "Glass of Skim Milk (or fortified soy/oat milk)"
    ],
    groceryItems: ["Rolled oats", "Whey or plant protein powder", "Skim milk", "Flaxseed / Omega-3"],
    regionTag: "global",
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["dairy", "gluten"],
    caloriesEst: 430,
    proteinGramsEst: 34,
    carbsGramsEst: 50,
    fatGramsEst: 9,
    fibreGramsEst: 7,
    sourceNote: "Estimated from standard USDA/IFCT reference averages; portion sizes vary."
  },
  {
    id: "bf-indian-moong-chilla",
    slot: "Breakfast",
    title: "Moong Dal Chilla & Curd",
    items: [
      "2 Moong Dal Chillas with grated paneer or tofu filling",
      "Small bowl of fresh homemade dahi (curd) or mint chutney",
      "Glass of water or unsweetened chai"
    ],
    groceryItems: ["Yellow moong dal", "Paneer or firm tofu", "Fresh coriander & mint", "Curd / yogurt"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["dairy"],
    caloriesEst: 410,
    proteinGramsEst: 26,
    carbsGramsEst: 46,
    fatGramsEst: 12,
    fibreGramsEst: 8,
    sourceNote: "Estimated from IFCT Indian food composition averages."
  },
  {
    id: "bf-vegan-poha-sprouts",
    slot: "Breakfast",
    title: "Vegetable Poha with Moong Sprouts",
    items: [
      "1 bowl Kanda Batata / Vegetable Poha with peas and curry leaves",
      "1/2 cup steamed moong sprouts with lemon juice",
      "Roasted pumpkin & sunflower seeds (1 tbsp)"
    ],
    groceryItems: ["Thick poha (flattened rice)", "Whole green moong", "Onion, peas, lemon", "Pumpkin seeds"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    caloriesEst: 380,
    proteinGramsEst: 15,
    carbsGramsEst: 60,
    fatGramsEst: 8,
    fibreGramsEst: 9,
    sourceNote: "Estimated from IFCT Indian food composition averages (allergen-free core option)."
  },
  {
    id: "bf-egg-bhurji-roti",
    slot: "Breakfast",
    title: "Egg Bhurji & Whole Wheat Phulka",
    items: [
      "2 whole eggs + 2 egg whites bhurji with onion, tomato, and spinach",
      "2 whole wheat phulkas (or 2 slices whole-grain toast)",
      "1 small seasonal fruit (guava or apple)"
    ],
    groceryItems: ["Eggs", "Whole wheat atta", "Spinach, tomato, onion", "Seasonal fruit"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "eggetarian"],
    allergenTags: ["eggs", "gluten"],
    caloriesEst: 440,
    proteinGramsEst: 28,
    carbsGramsEst: 44,
    fatGramsEst: 15,
    fibreGramsEst: 7,
    sourceNote: "Estimated from IFCT / USDA food averages."
  },

  // Snack
  {
    id: "sn-greek-yogurt-almonds",
    slot: "Snack",
    title: "Greek Yogurt with Honey & Almonds",
    items: [
      "Plain Greek Yogurt (1 cup) with 1 tsp Honey and sliced Almonds",
      "Bottle of Water (500 ml)"
    ],
    groceryItems: ["Plain Greek yogurt", "Raw almonds", "Honey"],
    regionTag: "global",
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["dairy", "nuts"],
    caloriesEst: 250,
    proteinGramsEst: 19,
    carbsGramsEst: 18,
    fatGramsEst: 11,
    fibreGramsEst: 3,
    sourceNote: "Estimated from standard USDA reference values."
  },
  {
    id: "sn-indian-roasted-chana-buttermilk",
    slot: "Snack",
    title: "Roasted Chana & Spiced Chaas",
    items: [
      "1/2 cup roasted black chana (chickpeas)",
      "1 glass jeera chaas (spiced buttermilk) or lemon water",
      "1 medium cucumber with chaat masala"
    ],
    groceryItems: ["Roasted chana", "Curd / buttermilk", "Cucumber", "Roasted cumin powder"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["dairy"],
    caloriesEst: 210,
    proteinGramsEst: 12,
    carbsGramsEst: 30,
    fatGramsEst: 4,
    fibreGramsEst: 7,
    sourceNote: "Estimated from IFCT Indian food composition averages."
  },
  {
    id: "sn-vegan-fruit-seeds",
    slot: "Snack",
    title: "Roasted Makhana & Fruit",
    items: [
      "1 cup dry-roasted makhana (fox nuts) with turmeric & black pepper",
      "1 medium banana or papaya bowl",
      "500 ml Water"
    ],
    groceryItems: ["Makhana (fox nuts)", "Papaya or banana", "Turmeric & black pepper"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    caloriesEst: 220,
    proteinGramsEst: 6,
    carbsGramsEst: 42,
    fatGramsEst: 3,
    fibreGramsEst: 5,
    sourceNote: "Estimated from IFCT averages (nut-free, dairy-free, gluten-free)."
  },

  // Lunch
  {
    id: "ln-chicken-salad-pretzels",
    slot: "Lunch",
    title: "Grilled Chicken Salad, Fruit & Pretzels",
    items: [
      "Mixed Green Salad with Grilled Chicken, Pineapple, and Orange Slices",
      "Small portion of Pretzels (or whole-grain crackers)",
      "Bottle of Water (500 ml)"
    ],
    groceryItems: ["Chicken breast", "Mixed salad greens", "Pineapple & oranges", "Pretzels"],
    regionTag: "global",
    dietaryTags: ["omnivore"],
    allergenTags: ["gluten"],
    caloriesEst: 480,
    proteinGramsEst: 38,
    carbsGramsEst: 56,
    fatGramsEst: 9,
    fibreGramsEst: 6,
    sourceNote: "Estimated from USDA FoodData Central averages."
  },
  {
    id: "ln-indian-rajma-rice-salad",
    slot: "Lunch",
    title: "Rajma Chawal & Kachumber Salad",
    items: [
      "1 bowl home-cooked Rajma (kidney bean curry) with minimal oil",
      "1 cup steamed brown or parboiled rice",
      "Fresh kachumber salad (cucumber, tomato, onion, lemon)"
    ],
    groceryItems: ["Rajma (kidney beans)", "Brown or parboiled rice", "Tomato, onion, cucumber", "Lemon"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    caloriesEst: 510,
    proteinGramsEst: 19,
    carbsGramsEst: 86,
    fatGramsEst: 8,
    fibreGramsEst: 14,
    sourceNote: "Estimated from IFCT Indian food composition averages."
  },
  {
    id: "ln-indian-dal-roti-sabzi",
    slot: "Lunch",
    title: "Toor Dal, Bhindi Sabzi & 2 Rotis",
    items: [
      "1 bowl yellow toor/arhar dal tadka",
      "1 cup bhindi (okra) or lauki sabzi",
      "2 whole wheat rotis + 1 small bowl dahi"
    ],
    groceryItems: ["Toor dal", "Bhindi or lauki", "Whole wheat atta", "Curd"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["gluten", "dairy"],
    caloriesEst: 495,
    proteinGramsEst: 20,
    carbsGramsEst: 76,
    fatGramsEst: 11,
    fibreGramsEst: 12,
    sourceNote: "Estimated from IFCT Indian food composition averages."
  },
  {
    id: "ln-indian-chicken-tikka-roti",
    slot: "Lunch",
    title: "Tandoori Chicken, Dal & Millet Roti",
    items: [
      "150g grilled/tandoori chicken breast with mint chutney",
      "1 small bowl yellow moong dal",
      "2 jowar or bajra rotis + green salad"
    ],
    groceryItems: ["Chicken breast", "Jowar/bajra flour", "Yellow moong dal", "Mint & cucumber"],
    regionTag: "indian",
    dietaryTags: ["omnivore"],
    allergenTags: [],
    caloriesEst: 520,
    proteinGramsEst: 42,
    carbsGramsEst: 54,
    fatGramsEst: 12,
    fibreGramsEst: 9,
    sourceNote: "Estimated from IFCT Indian food composition averages."
  },

  // Dinner
  {
    id: "dn-halibut-rice-spinach",
    slot: "Dinner",
    title: "Grilled Halibut, Brown Rice & Spinach",
    items: [
      "Grilled Halibut Steak w/ squeezed Lemon",
      "Cooked Brown Rice (1 cup)",
      "Sauteed Spinach with garlic",
      "Bottle of Water (500 ml)"
    ],
    groceryItems: ["Halibut or white fish fillet", "Brown rice", "Fresh spinach", "Lemon & garlic"],
    regionTag: "global",
    dietaryTags: ["omnivore", "pescatarian"],
    allergenTags: ["fish"],
    caloriesEst: 460,
    proteinGramsEst: 39,
    carbsGramsEst: 48,
    fatGramsEst: 11,
    fibreGramsEst: 6,
    sourceNote: "Estimated from USDA FoodData Central averages."
  },
  {
    id: "dn-indian-paneer-palak-roti",
    slot: "Dinner",
    title: "Palak Paneer / Tofu & Phulkas",
    items: [
      "1 bowl light home-style Palak Paneer (or Palak Tofu for vegan)",
      "2 whole wheat or jowar phulkas",
      "Steamed cucumber & carrot sticks"
    ],
    groceryItems: ["Fresh spinach", "Paneer or tofu", "Whole wheat or jowar flour", "Carrot & cucumber"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["dairy", "gluten"],
    caloriesEst: 470,
    proteinGramsEst: 24,
    carbsGramsEst: 50,
    fatGramsEst: 18,
    fibreGramsEst: 9,
    sourceNote: "Estimated from IFCT Indian food composition averages."
  },
  {
    id: "dn-vegan-chana-masala-quinoa",
    slot: "Dinner",
    title: "Chana Masala, Quinoa/Millet & Greens",
    items: [
      "1 bowl chickpea (kabuli chana) masala cooked with tomato & ginger",
      "1 cup cooked quinoa or foxtail millet",
      "Sauteed spinach and bell peppers"
    ],
    groceryItems: ["Chickpeas", "Quinoa or foxtail millet", "Spinach & bell peppers", "Ginger & tomato"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    caloriesEst: 450,
    proteinGramsEst: 18,
    carbsGramsEst: 72,
    fatGramsEst: 9,
    fibreGramsEst: 15,
    sourceNote: "Estimated from IFCT / USDA averages (allergen-free plant-based dinner)."
  },
  {
    id: "dn-indian-fish-curry-rice",
    slot: "Dinner",
    title: "Home-Style Fish Curry & Red/Brown Rice",
    items: [
      "150g simmered coastal fish curry (rohu/surmai) in light tomato-tamarind gravy",
      "1 cup steamed brown or red matta rice",
      "Stir-fried cabbage & green beans (poriyal)"
    ],
    groceryItems: ["Fresh fish fillets", "Brown or matta rice", "Cabbage & green beans", "Tomato & spices"],
    regionTag: "indian",
    dietaryTags: ["omnivore", "pescatarian"],
    allergenTags: ["fish"],
    caloriesEst: 490,
    proteinGramsEst: 36,
    carbsGramsEst: 55,
    fatGramsEst: 12,
    fibreGramsEst: 7,
    sourceNote: "Estimated from IFCT Indian food composition averages."
  }
];

export const FOOD_CATALOG: FoodCatalogItem[] = [
  {
    id: "food-oatmeal-whey",
    name: "Oatmeal (50g dry) + 1 scoop Protein Powder",
    category: "Breakfast",
    regionTag: "global",
    servingSize: "1 bowl (~300g cooked)",
    caloriesEst: 310,
    proteinG: 28,
    carbsG: 36,
    fatG: 5,
    fibreG: 5,
    dietaryTags: ["omnivore", "vegetarian", "eggetarian"],
    allergenTags: ["dairy", "gluten"],
    sourceLabel: "USDA estimate"
  },
  {
    id: "food-moong-chilla",
    name: "Moong Dal Chilla (2 medium)",
    category: "Breakfast",
    regionTag: "indian",
    servingSize: "2 chillas (~180g)",
    caloriesEst: 260,
    proteinG: 16,
    carbsG: 36,
    fatG: 5,
    fibreG: 6,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-idli-sambar",
    name: "Steamed Idli (3) + Vegetable Sambar",
    category: "Breakfast",
    regionTag: "indian",
    servingSize: "3 idlis + 1 bowl sambar",
    caloriesEst: 320,
    proteinG: 11,
    carbsG: 60,
    fatG: 4,
    fibreG: 6,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-greek-yogurt-honey",
    name: "Plain Greek Yogurt + Honey + Almonds",
    category: "Snack",
    regionTag: "global",
    servingSize: "1 cup (200g) + 10 almonds",
    caloriesEst: 250,
    proteinG: 19,
    carbsG: 18,
    fatG: 11,
    fibreG: 3,
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["dairy", "nuts"],
    sourceLabel: "USDA estimate"
  },
  {
    id: "food-roasted-chana",
    name: "Roasted Kala Chana",
    category: "Snack",
    regionTag: "indian",
    servingSize: "1/2 cup (50g)",
    caloriesEst: 180,
    proteinG: 10,
    carbsG: 28,
    fatG: 3,
    fibreG: 7,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-rajma-chawal",
    name: "Rajma Curry + Steamed Brown Rice",
    category: "Lunch",
    regionTag: "indian",
    servingSize: "1 bowl rajma + 1 cup rice",
    caloriesEst: 460,
    proteinG: 17,
    carbsG: 80,
    fatG: 7,
    fibreG: 12,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-grilled-chicken-salad",
    name: "Grilled Chicken Mixed Salad w/ Citrus",
    category: "Lunch",
    regionTag: "global",
    servingSize: "1 large bowl (~350g)",
    caloriesEst: 360,
    proteinG: 35,
    carbsG: 32,
    fatG: 8,
    fibreG: 5,
    dietaryTags: ["omnivore"],
    allergenTags: [],
    sourceLabel: "USDA estimate"
  },
  {
    id: "food-toor-dal-roti",
    name: "Toor Dal Tadka + 2 Whole Wheat Rotis",
    category: "Lunch",
    regionTag: "indian",
    servingSize: "1 bowl dal + 2 rotis",
    caloriesEst: 410,
    proteinG: 16,
    carbsG: 66,
    fatG: 8,
    fibreG: 10,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: ["gluten"],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-halibut-rice-spinach",
    name: "Grilled Halibut + Brown Rice + Spinach",
    category: "Dinner",
    regionTag: "global",
    servingSize: "150g fish + 1 cup rice + 1 cup greens",
    caloriesEst: 460,
    proteinG: 39,
    carbsG: 48,
    fatG: 11,
    fibreG: 6,
    dietaryTags: ["omnivore", "pescatarian"],
    allergenTags: ["fish"],
    sourceLabel: "USDA estimate"
  },
  {
    id: "food-palak-tofu",
    name: "Palak Tofu + 2 Jowar Bhakris",
    category: "Dinner",
    regionTag: "indian",
    servingSize: "1 bowl + 2 rotis",
    caloriesEst: 420,
    proteinG: 20,
    carbsG: 54,
    fatG: 13,
    fibreG: 10,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: ["soy"],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-1-katori-dal",
    name: "1 Katori Dal (Toor / Moong Tadka)",
    category: "Lunch",
    regionTag: "indian",
    servingSize: "1 katori (~150g)",
    caloriesEst: 155,
    proteinG: 9,
    carbsG: 22,
    fatG: 3.5,
    fibreG: 5,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-2-phulka",
    name: "2 Whole Wheat Phulkas / Rotis",
    category: "Lunch",
    regionTag: "indian",
    servingSize: "2 phulkas (~70g)",
    caloriesEst: 190,
    proteinG: 6,
    carbsG: 38,
    fatG: 1.5,
    fibreG: 5,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: ["gluten"],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-1-cup-rice",
    name: "1 Cup Cooked Rice (Steamed)",
    category: "Lunch",
    regionTag: "indian",
    servingSize: "1 cup (~160g)",
    caloriesEst: 205,
    proteinG: 4.2,
    carbsG: 45,
    fatG: 0.4,
    fibreG: 1,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    sourceLabel: "IFCT / USDA estimate"
  },
  {
    id: "food-2-whole-eggs",
    name: "2 Whole Boiled / Scrambled Eggs",
    category: "Breakfast",
    regionTag: "global",
    servingSize: "2 large eggs (~100g)",
    caloriesEst: 145,
    proteinG: 12.6,
    carbsG: 1.1,
    fatG: 9.8,
    fibreG: 0,
    dietaryTags: ["omnivore", "eggetarian"],
    allergenTags: ["eggs"],
    sourceLabel: "USDA estimate"
  },
  {
    id: "food-1-scoop-whey",
    name: "1 Scoop Whey Protein (in Water)",
    category: "Snack",
    regionTag: "global",
    servingSize: "1 scoop (~32g)",
    caloriesEst: 120,
    proteinG: 24,
    carbsG: 3,
    fatG: 1.5,
    fibreG: 0,
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["dairy"],
    sourceLabel: "Standard label estimate"
  },
  {
    id: "food-1-scoop-plant-protein",
    name: "1 Scoop Pea-Rice Plant Protein",
    category: "Snack",
    regionTag: "global",
    servingSize: "1 scoop (~33g)",
    caloriesEst: 125,
    proteinG: 22,
    carbsG: 4,
    fatG: 2,
    fibreG: 2,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    sourceLabel: "Standard label estimate"
  },
  {
    id: "food-100g-paneer",
    name: "100g Low-Fat Grilled Paneer",
    category: "Dinner",
    regionTag: "indian",
    servingSize: "100g cubes",
    caloriesEst: 230,
    proteinG: 19,
    carbsG: 3,
    fatG: 16,
    fibreG: 0,
    dietaryTags: ["omnivore", "vegetarian", "eggetarian", "pescatarian"],
    allergenTags: ["dairy"],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-100g-chicken-breast",
    name: "100g Grilled Chicken Breast",
    category: "Dinner",
    regionTag: "global",
    servingSize: "100g cooked",
    caloriesEst: 165,
    proteinG: 31,
    carbsG: 0,
    fatG: 3.6,
    fibreG: 0,
    dietaryTags: ["omnivore"],
    allergenTags: [],
    sourceLabel: "USDA estimate"
  },
  {
    id: "food-50g-soya-chunks",
    name: "50g Dry Soya Chunks (Cooked Sabzi)",
    category: "Lunch",
    regionTag: "indian",
    servingSize: "50g dry (~150g cooked)",
    caloriesEst: 172,
    proteinG: 26,
    carbsG: 16,
    fatG: 0.3,
    fibreG: 6.5,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: ["soy"],
    sourceLabel: "IFCT estimate"
  },
  {
    id: "food-1-banana",
    name: "1 Medium Banana",
    category: "Snack",
    regionTag: "global",
    servingSize: "1 medium (~118g)",
    caloriesEst: 105,
    proteinG: 1.3,
    carbsG: 27,
    fatG: 0.4,
    fibreG: 3.1,
    dietaryTags: ["omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"],
    allergenTags: [],
    sourceLabel: "USDA estimate"
  }
];
