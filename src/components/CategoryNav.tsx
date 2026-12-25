import type { Category } from "../types";

export function CategoryNav({
  categories,
  activeCategory,
  onSelect
}: {
  categories: Category[];
  activeCategory: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav className="category-nav" aria-label="Menu categories">
      <div className="category-scroll">
        <button className={`category-pill ${activeCategory === "all" ? "active" : ""}`} onClick={() => onSelect("all")}>Everything</button>
        {categories.map((category) => (
          <button
            key={category.id}
            className={`category-pill ${activeCategory === category.id ? "active" : ""}`}
            onClick={() => onSelect(category.id)}
          >
            {category.name}
          </button>
        ))}
      </div>
    </nav>
  );
}
