import "dotenv/config";
import { prisma } from "../server/prisma.js";

const menu = [
  {
    category: "Brews",
    slug: "brews",
    products: [
      {
        name: "Moka Latte",
        description: "Café latte with rich chocolate and coffee.",
        priceCents: 15000,
        imageUrl: "/cafe-placeholder.svg",
        isVegetarian: true
      },
      {
        name: "Classic Cappuccino",
        description: "Espresso finished with warm, foamed milk.",
        priceCents: 14000,
        imageUrl: "/cafe-placeholder.svg",
        isVegetarian: true
      }
    ]
  },
  {
    category: "Refreshments",
    slug: "refreshments",
    products: [
      {
        name: "Iced Café Coffee",
        description: "Chilled coffee served fresh over ice.",
        priceCents: 13000,
        imageUrl: "/cafe-placeholder.svg",
        isVegetarian: true
      },
      {
        name: "Chocolate Cold Coffee",
        description: "Creamy cold coffee with chocolate.",
        priceCents: 16000,
        imageUrl: "/cafe-placeholder.svg",
        isVegetarian: true
      }
    ]
  },
  {
    category: "Café Bites",
    slug: "cafe-bites",
    products: [
      {
        name: "Café Chicken Sandwich",
        description: "A hearty chicken sandwich for an everyday café craving.",
        priceCents: 18000,
        imageUrl: "/cafe-placeholder.svg",
        isVegetarian: false
      },
      {
        name: "Crispy Fries",
        description: "Golden, crisp café fries.",
        priceCents: 12000,
        imageUrl: "/cafe-placeholder.svg",
        isVegetarian: true
      },
      {
        name: "Café Burger",
        description: "A satisfying café-style burger.",
        priceCents: 19000,
        imageUrl: "/cafe-placeholder.svg",
        isVegetarian: false
      }
    ]
  }
];

const legacyCategorySlugs = ["brunch", "bowls", "treats"];
const legacyCategoryNames = ["All-day brunch", "Feel-good bowls", "Little treats"];
const legacyProductNames = [
  "Berry cloud pancakes",
  "Cocoa date brownie",
  "Garden goddess bowl",
  "Rainbow crunch bowl",
  "Sticky sesame chicken",
  "Sunrise avocado toast"
];

async function seed() {
  await prisma.product.deleteMany({
    where: {
      orderItems: { none: {} },
      OR: [
        { name: { in: legacyProductNames } },
        { category: { slug: { in: legacyCategorySlugs } } }
      ]
    }
  });
  await prisma.category.deleteMany({
    where: {
      products: { none: {} },
      OR: [
        { slug: { in: legacyCategorySlugs } },
        { name: { in: legacyCategoryNames } }
      ]
    }
  });

  for (const section of menu) {
    const category = await prisma.category.upsert({
      where: { slug: section.slug },
      update: { name: section.category },
      create: { name: section.category, slug: section.slug }
    });

    for (const product of section.products) {
      const existing = await prisma.product.findFirst({
        where: { name: product.name, categoryId: category.id }
      });
      if (existing) {
        await prisma.product.update({ where: { id: existing.id }, data: product });
      } else {
        await prisma.product.create({ data: { ...product, categoryId: category.id } });
      }
    }
  }
}

seed()
  .catch((error: unknown) => {
    console.error("Could not seed the database:", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
