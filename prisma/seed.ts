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
        imageUrl: "https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?auto=format&fit=crop&w=900&q=85",
        isVegetarian: true
      },
      {
        name: "Classic Cappuccino",
        description: "Espresso finished with warm, foamed milk.",
        priceCents: 14000,
        imageUrl: "https://images.unsplash.com/photo-1534778101976-62847782c213?auto=format&fit=crop&w=900&q=85",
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
        imageUrl: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=85",
        isVegetarian: true
      },
      {
        name: "Chocolate Cold Coffee",
        description: "Creamy cold coffee with chocolate.",
        priceCents: 16000,
        imageUrl: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=900&q=85",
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
        imageUrl: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=85",
        isVegetarian: false
      },
      {
        name: "Crispy Fries",
        description: "Golden, crisp café fries.",
        priceCents: 12000,
        imageUrl: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=85",
        isVegetarian: true
      },
      {
        name: "Café Burger",
        description: "A satisfying café-style burger.",
        priceCents: 19000,
        imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=85",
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
