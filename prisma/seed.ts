import "dotenv/config";
import { prisma } from "../server/prisma.js";

const menu = [
  {
    category: "All-day brunch",
    slug: "brunch",
    products: [
      {
        name: "Garden goddess bowl",
        description: "Herby greens, avocado, crispy chickpeas & lemon tahini.",
        priceCents: 1290,
        imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85",
        isVegetarian: true
      },
      {
        name: "Sunrise avocado toast",
        description: "Sourdough, smashed avocado, chili flakes & a jammy egg.",
        priceCents: 990,
        imageUrl: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=900&q=85",
        isVegetarian: false
      }
    ]
  },
  {
    category: "Feel-good bowls",
    slug: "bowls",
    products: [
      {
        name: "Rainbow crunch bowl",
        description: "Brown rice, pickled veggies, edamame & sesame crunch.",
        priceCents: 1150,
        imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=85",
        isVegetarian: true
      },
      {
        name: "Sticky sesame chicken",
        description: "Ginger chicken, fluffy rice, greens & a sweet-savory glaze.",
        priceCents: 1390,
        imageUrl: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85",
        isVegetarian: false
      }
    ]
  },
  {
    category: "Little treats",
    slug: "treats",
    products: [
      {
        name: "Berry cloud pancakes",
        description: "Fluffy buttermilk stacks with berries & maple cream.",
        priceCents: 890,
        imageUrl: "https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=900&q=85",
        isVegetarian: true
      },
      {
        name: "Cocoa date brownie",
        description: "Rich, fudgy and naturally sweetened with dates.",
        priceCents: 490,
        imageUrl: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=85",
        isVegetarian: true
      }
    ]
  }
];

async function seed() {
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
