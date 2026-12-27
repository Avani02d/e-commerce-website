/**
 * What can be compared inside each product family. One list drives the seed script, search,
 * comparison and product pages.
 *
 * better: "more" | "less" when the difference helps every shopper, otherwise left out.
 */
const text = (label) => ({ label, type: "text" });
const yesNo = (label, better) => ({ label, type: "boolean", ...(better && { better }) });
const number = (label, unit, better) => ({ label, type: "number", unit, ...(better && { better }) });

const weight = number("Weight", "g", "less");
const size = text("Size");
const material = text("Material");

export const FAMILIES = {
  headphones: {
    name: "Headphones", category: "Electronics", subcategory: "Audio",
    attributes: {
      type: text("Fit"), connection: text("Connection"), battery_h: number("Battery life", "h", "more"),
      microphone: yesNo("Microphone", "more"), noise_cancelling: yesNo("Noise cancelling", "more"),
      charging: text("Charging"), material, weight_g: weight
    }
  },
  earbuds: {
    name: "Earbuds", category: "Electronics", subcategory: "Audio",
    attributes: {
      connection: text("Connection"), battery_h: number("Battery life", "h", "more"),
      battery_with_case_h: number("Battery with case", "h", "more"), microphone: yesNo("Microphone", "more"),
      noise_cancelling: yesNo("Noise cancelling", "more"), water_rating: text("Water rating"), weight_g: weight
    }
  },
  speakers: {
    name: "Bluetooth speakers", category: "Electronics", subcategory: "Audio",
    attributes: {
      connection: text("Connection"), power_w: number("Power", "W", "more"), battery_h: number("Battery life", "h", "more"),
      water_rating: text("Water rating"), material, size, weight_g: weight
    }
  },
  "laptop-sleeves": {
    name: "Laptop sleeves", category: "Accessories", subcategory: "Laptop protection",
    attributes: {
      fits_up_to_in: number("Fits laptops up to", "in"), material, protection: text("Protection"),
      water_resistant: yesNo("Water-resistant", "more"), size, weight_g: weight
    }
  },
  backpacks: {
    name: "Backpacks", category: "Accessories", subcategory: "Bags",
    attributes: {
      capacity_l: number("Capacity", "l", "more"), fits_up_to_in: number("Fits laptops up to", "in"), pockets: number("Pockets", "", "more"),
      material, water_resistant: yesNo("Water-resistant", "more"), size, weight_g: weight
    }
  },
  totes: {
    name: "Totes", category: "Accessories", subcategory: "Bags",
    attributes: {
      capacity_l: number("Capacity", "l", "more"), closure: text("Closure"), laptop_pocket: yesNo("Laptop pocket", "more"),
      material, size, weight_g: weight
    }
  },
  mugs: {
    name: "Mugs and tumblers", category: "Home", subcategory: "Drinkware",
    attributes: {
      capacity_ml: number("Capacity", "ml", "more"), material, insulated: yesNo("Insulated", "more"),
      keeps_hot_h: number("Keeps drinks hot", "h", "more"), lid: yesNo("Lid", "more"),
      dishwasher_safe: yesNo("Dishwasher-safe", "more"), size, weight_g: weight
    }
  },
  "desk-lamps": {
    name: "Desk lamps", category: "Home", subcategory: "Lighting",
    attributes: {
      brightness_lm: number("Brightness", "lm", "more"), light_colour: text("Light colour"), dimmable: yesNo("Dimmable", "more"),
      power: text("Power source"), material, height_cm: number("Height", "cm"), weight_g: number("Weight", "g")
    }
  },
  sneakers: {
    name: "Sneakers", category: "Footwear", subcategory: "Everyday shoes",
    attributes: {
      upper: text("Upper"), sole: text("Sole"), closure: text("Closure"),
      water_resistant: yesNo("Water-resistant", "more"), best_for: text("Best for"), weight_g: number("Weight per shoe", "g", "less")
    }
  }
};
