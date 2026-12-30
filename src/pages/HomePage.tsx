import { useMemo, useState } from 'react';
import { ArrowRight, Mail, MessageCircle, Search, Send, Sparkles, Star, X } from 'lucide-react';
import { BannerSlider } from '../components/BannerSlider';
import { safeExternalUrl } from '../components/ContactChannels';
import { ProductCard } from '../components/ProductCard';
import { useMarketplace } from '../hooks/useMarketplace';

export function HomePage() {
  const { products, categories, banners, settings, selectedCategory, setSelectedCategory } = useMarketplace();
  const [searchQuery, setSearchQuery] = useState('');

  const filterButtons = useMemo(() => {
    const activeCats = categories
      .filter((c) => c.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => c.name);
    return ['Recent Choices', 'Most Popular', ...activeCats, 'All Products'];
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      if (!matchesQuery) return false;

      if (selectedCategory === 'All Products') return true;
      if (selectedCategory === 'Recent Choices') return p.isRecent;
      if (selectedCategory === 'Most Popular') return p.isPopular;
      return p.category.toLowerCase() === selectedCategory.toLowerCase();
    });
  }, [products, selectedCategory, searchQuery]);

  // Group by category when showing All Products without active search
  const groupedSections = useMemo(() => {
    if (selectedCategory !== 'All Products' || searchQuery.trim()) {
      return [{ title: selectedCategory, items: filteredProducts }];
    }
    const orderedNames = categories
      .filter((c) => c.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => c.name);
    const groups: { title: string; items: typeof products }[] = [];
    for (const name of orderedNames) {
      const items = filteredProducts.filter((p) => p.category.toLowerCase() === name.toLowerCase());
      if (items.length > 0) groups.push({ title: name, items });
    }
    const leftover = filteredProducts.filter(
      (p) => !orderedNames.some((n) => n.toLowerCase() === p.category.toLowerCase())
    );
    if (leftover.length > 0) groups.push({ title: 'More Products', items: leftover });
    return groups;
  }, [categories, filteredProducts, searchQuery, selectedCategory]);

  const socialCards = [
    { name: 'Instagram', sub: settings.instagramSub?.trim() || 'Visit our profile', href: safeExternalUrl(settings.instagramUrl, ''), color: 'text-pink-500 bg-pink-50 dark:bg-pink-500/15', icon: Sparkles },
    { name: 'Telegram', sub: settings.telegramSub?.trim() || 'Join our channel', href: safeExternalUrl(settings.telegramUrl, ''), color: 'text-sky-500 bg-sky-50 dark:bg-sky-500/15', icon: Send },
    { name: 'WhatsApp', sub: settings.whatsappSub?.trim() || 'Chat with support', href: safeExternalUrl(settings.whatsappUrl, ''), color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-500/15', icon: MessageCircle },
    { name: 'Discord', sub: settings.discordSub?.trim() || 'Join our community', href: safeExternalUrl(settings.discordUrl, ''), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-500/15', icon: Star },
    { name: 'YouTube', sub: settings.youtubeSub?.trim() || 'Watch tutorials', href: safeExternalUrl(settings.youtubeUrl, ''), color: 'text-red-500 bg-red-50 dark:bg-red-500/15', icon: ArrowRight },
    { name: 'Email', sub: settings.emailSub?.trim() || 'Send us a message', href: settings.supportEmail?.trim() ? `mailto:${settings.supportEmail.trim()}` : '', color: 'text-blue-500 bg-blue-50 dark:bg-blue-500/15', icon: Mail },
  ].filter((c) => Boolean(c.href));

  return (
    <div className="space-y-5 sm:space-y-6 animate-ac-fade">
      {/* Editable Announcement Banner */}
      {settings.announcement?.trim() && !/earn\s+\d+\s+diamonds/i.test(settings.announcement) && (
        <div className="rounded-2xl border border-red-200/80 dark:border-red-500/30 bg-red-50/90 dark:bg-red-500/10 px-4 py-2.5 text-center text-xs sm:text-[13px] font-semibold text-[#b9091b] dark:text-red-200">
          {settings.announcement}
        </div>
      )}

      {/* Hero Banner Slider */}
      <BannerSlider banners={banners} />

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={settings.searchPlaceholder?.trim() || 'Search gaming tools, packages, or categories...'}
          aria-label="Search products"
          className="h-12 w-full rounded-2xl ac-card pl-11 pr-10 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/60"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Category Filter Buttons */}
      <div id="catalog" className="flex flex-wrap items-center gap-2">
        {filterButtons.map((cat) => {
          const active = selectedCategory === cat;
          const isPopular = cat === 'Most Popular';
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs sm:text-[13px] font-semibold transition whitespace-nowrap shrink-0 border ${
                active
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-200 shadow-sm'
                  : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131c31] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-500/50'
              }`}
            >
              {isPopular && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
              {cat}
            </button>
          );
        })}
      </div>

      {/* Product Marketplace Grid Sections */}
      {products.length === 0 && !searchQuery.trim() ? (
        <div className="ac-card rounded-3xl p-10 text-center">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">No products added yet</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            New products will appear here as soon as they are published.
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="ac-card rounded-3xl p-10 text-center">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">No products match your search</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try clearing your search or switching to All Products.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All Products');
            }}
            className="mt-4 h-10 rounded-xl ac-btn-gradient px-5 text-sm font-bold text-white"
          >
            Show All Products
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {groupedSections.map((group) => (
            <section key={group.title} className="space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2.5 font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight text-slate-900 dark:text-white">
                  <span className="inline-block h-5 w-1.5 rounded-full bg-gradient-to-b from-blue-500 to-violet-600" />
                  {group.title}
                </h2>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                {group.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Community & Support Links Grid */}
      {socialCards.length > 0 && (
        <section className="pt-2">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
            {socialCards.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.name}
                  href={item.href}
                  target={item.href.startsWith('http') ? '_blank' : undefined}
                  rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="ac-card flex items-center gap-3 rounded-2xl p-3 sm:p-3.5 hover:-translate-y-0.5 transition"
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.color}`}>
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.sub}</p>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
