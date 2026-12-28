import { ArrowRight, LayoutGrid } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { useMarketplace } from '../hooks/useMarketplace';

export function CategoriesPage() {
  const { categories, products, selectedCategory, setSelectedCategory } = useMarketplace();
  const navigate = useNavigate();

  const visibleCats = categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder);

  const chooseCategory = (name: string) => {
    setSelectedCategory(name);
    navigate('/');
  };

  const filtered =
    selectedCategory === 'All Products'
      ? products
      : products.filter((p) => p.category.toLowerCase() === selectedCategory.toLowerCase());

  return (
    <div className="space-y-6 animate-ac-fade">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          <LayoutGrid className="h-6 w-6 text-[#e11d2e]" />
          Browse Categories
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Pick any category to filter the ADMIN CHEATS catalog instantly.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => chooseCategory('All Products')}
          className="ac-card flex flex-col justify-between rounded-2xl p-4 text-left hover:border-blue-400 transition"
        >
          <span className="font-display text-base font-extrabold text-slate-900 dark:text-white">All Products</span>
          <span className="mt-2 flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400">
            <span>{products.length} items</span>
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>

        {visibleCats.map((cat) => {
          const count = products.filter((p) => p.category.toLowerCase() === cat.name.toLowerCase()).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => chooseCategory(cat.name)}
              className="ac-card flex flex-col justify-between rounded-2xl p-4 text-left hover:border-blue-400 transition"
            >
              <span className="font-display text-base font-extrabold text-slate-900 dark:text-white">{cat.name}</span>
              <span className="mt-2 flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400">
                <span>{count} {count === 1 ? 'item' : 'items'}</span>
                <ArrowRight className="h-4 w-4" />
              </span>
            </button>
          );
        })}
      </div>

      <section className="space-y-3.5 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            Featured Preview ({selectedCategory})
          </h2>
          {selectedCategory !== 'All Products' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('All Products')}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Reset
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {filtered.slice(0, 8).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
