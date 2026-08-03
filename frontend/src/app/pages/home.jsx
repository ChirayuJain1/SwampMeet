import React, { useState, useMemo, useEffect, useRef, useLayoutEffect } from 'react';
import { useLocation } from 'react-router';
import { useAuth } from '../contexts/authContext';
import { searchListings, fetchCategories } from '../services/api';
import { applyBrowseListingPatch, subscribeListingUpdates } from '../utils/listingLiveUpdates';
import { ItemCard } from '../components/itemCard';
import { Button } from '../components/ui/button';
import { Search, Filter, X, ChevronLeft, ChevronRight, Check, GraduationCap, BookOpen, MapPin } from 'lucide-react';
import { cn } from '../components/ui/utils';

const LISTING_CONDITIONS = ['New', 'Like New', 'Good', 'Fair'];
const FALLBACK_CATEGORY_NAMES = ['Electronics', 'Furniture', 'Learning Materials', 'Miscellaneous'];
const REMOVED_CATEGORIES = new Set(['Books', 'Rentals']);

const sortOptions = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-low', label: 'Price: Low to high' },
  { value: 'price-high', label: 'Price: High to low' },
  { value: 'title-asc', label: 'Title: A to Z' },
  { value: 'title-desc', label: 'Title: Z to A' },
];

const conditionOptions = [
  { value: 'all', label: 'All conditions' },
  ...LISTING_CONDITIONS.map((c) => ({ value: c, label: c })),
];

const SORT_LABEL_BY_VALUE = new Map(sortOptions.map((o) => [o.value, o.label]));

const filtersMenuScrollbarClassName =
  '[scrollbar-width:thin] [-ms-overflow-style:auto] [&::-webkit-scrollbar]:!block [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:rounded-md [&::-webkit-scrollbar-track]:bg-muted/40 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-border';

function conditionMatchesFilter(itemCondition, filterValue) {
  const a = (itemCondition ?? '').trim().toLowerCase();
  const b = filterValue.trim().toLowerCase();
  return a === b;
}

function normalizeSavedCategory(value) {
  if (value === 'Books') return 'Learning Materials';
  return value || 'all';
}

const FILTER_STATE_KEY = 'sfsu-marketplace-filters';
const PAGE_STATE_KEY = 'sfsu-marketplace-page';
const SCROLL_POSITION_KEY = 'sfsu-marketplace-scroll';

const saveFilterState = (state) => sessionStorage.setItem(FILTER_STATE_KEY, JSON.stringify(state));
const loadFilterState = () => {
  try { return JSON.parse(sessionStorage.getItem(FILTER_STATE_KEY) || 'null'); } catch { return null; }
};
const savePageState = (page) => sessionStorage.setItem(PAGE_STATE_KEY, page.toString());
const loadPageState = () => {
  const s = sessionStorage.getItem(PAGE_STATE_KEY);
  return s ? parseInt(s, 10) : 1;
};

// Shared filter panel used by both the desktop sidebar and the mobile modal
function FilterPanel({
  sortBy, onSortChange,
  category, onCategoryChange,
  condition, onConditionChange,
  hasCourseCode, onHasCourseCodeChange,
  hideMyListings, onHideMyListingsChange,
  showOnlyMyListings, onShowOnlyMyListingsChange,
  hasMyListings, user, categories,
  scrollable, scrollMaxHeight,
}) {
  const rowCls = (active) =>
    `flex w-full items-center justify-between rounded-md px-2 py-1 text-sm transition-colors hover:bg-[#442C8B]/10 cursor-pointer ${active ? 'text-[#442C8B] font-semibold' : 'text-gray-700'}`;

  const checkboxLabelCls = (active) =>
    `flex items-center gap-2 rounded-md px-2 py-1 text-sm transition-colors hover:bg-[#442C8B]/10 cursor-pointer ${active ? 'text-[#442C8B] font-semibold' : 'text-gray-700'}`;

  const content = (
    <div className="space-y-2.5">
      {/* Sort by */}
      <div>
        <p className="mb-1 px-1 text-[10px] font-bold uppercase tracking-widest text-[#442C8B]">Sort by</p>
        {sortOptions.map((opt) => (
          <button key={opt.value} type="button" onClick={() => onSortChange(opt.value)} className={rowCls(sortBy === opt.value)}>
            {opt.label}
            {sortBy === opt.value && <Check className="h-3.5 w-3.5 shrink-0 text-[#442C8B]" aria-hidden />}
          </button>
        ))}
      </div>

      <hr className="border-[#442C8B]/15" />

      {/* Categories */}
      <div>
        <p className="mb-1 px-1 text-[10px] font-bold uppercase tracking-widest text-[#442C8B]">Category</p>
        <button type="button" onClick={() => onCategoryChange('all')} className={rowCls(category === 'all')}>
          All Categories
          {category === 'all' && <Check className="h-3.5 w-3.5 shrink-0 text-[#442C8B]" aria-hidden />}
        </button>
        {categories.map((cat) => (
          <button key={cat} type="button" onClick={() => onCategoryChange(cat)} className={rowCls(category === cat)}>
            {cat}
            {category === cat && <Check className="h-3.5 w-3.5 shrink-0 text-[#442C8B]" aria-hidden />}
          </button>
        ))}
      </div>

      <hr className="border-[#442C8B]/15" />

      {/* Course Code */}
      <div>
        <p className="mb-1 px-1 text-[10px] font-bold uppercase tracking-widest text-[#442C8B]">Course Code</p>
        <label className={checkboxLabelCls(hasCourseCode)}>
          <input
            type="checkbox"
            checked={hasCourseCode}
            onChange={(e) => onHasCourseCodeChange(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-300 accent-[#442C8B]"
          />
          Has Course Code
        </label>
      </div>

      {/* My Listings — only shown when the logged-in user has at least one listing */}
      {user && hasMyListings && (
        <>
          <hr className="border-[#442C8B]/15" />
          <div>
            <p className="mb-1 px-1 text-[10px] font-bold uppercase tracking-widest text-[#442C8B]">My Listings</p>
            <label className={checkboxLabelCls(hideMyListings)}>
              <input
                type="checkbox"
                checked={hideMyListings}
                onChange={(e) => {
                  if (e.target.checked) onShowOnlyMyListingsChange(false);
                  onHideMyListingsChange(e.target.checked);
                }}
                className="h-3.5 w-3.5 rounded border-gray-300 accent-[#442C8B]"
              />
              Hide my Listings
            </label>
            <label className={checkboxLabelCls(showOnlyMyListings)}>
              <input
                type="checkbox"
                checked={showOnlyMyListings}
                onChange={(e) => {
                  if (e.target.checked) onHideMyListingsChange(false);
                  onShowOnlyMyListingsChange(e.target.checked);
                }}
                className="h-3.5 w-3.5 rounded border-gray-300 accent-[#442C8B]"
              />
              Show only my Listings
            </label>
          </div>
        </>
      )}

      <hr className="border-[#442C8B]/15" />

      {/* Condition */}
      <div>
        <p className="mb-1 px-1 text-[10px] font-bold uppercase tracking-widest text-[#442C8B]">Condition</p>
        {conditionOptions.map((opt) => (
          <button key={opt.value} type="button" onClick={() => onConditionChange(opt.value)} className={rowCls(condition === opt.value)}>
            {opt.label}
            {condition === opt.value && <Check className="h-3.5 w-3.5 shrink-0 text-[#442C8B]" aria-hidden />}
          </button>
        ))}
      </div>
    </div>
  );

  if (scrollable) {
    return (
      <div
        className="overflow-y-auto overflow-x-hidden pb-8 [scrollbar-width:thin] [scrollbar-color:transparent_transparent] hover:[scrollbar-color:rgba(0,0,0,0.2)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-transparent [&:hover::-webkit-scrollbar-thumb]:bg-black/20 [&::-webkit-scrollbar-thumb]:transition-colors"
        style={{ maxHeight: scrollMaxHeight }}
      >
        {content}
      </div>
    );
  }

  return content;
}

export default function Home() {
  const { user } = useAuth();
  const location = useLocation();
  const itemsGridRef = useRef(null);
  const filtersRef = useRef(null);
  const filtersTriggerRef = useRef(null);
  const sentinelRef = useRef(null);
  const [filtersMenuOpen, setFiltersMenuOpen] = useState(false);
  const [isBarFixed, setIsBarFixed] = useState(false);
  const [navbarHeight, setNavbarHeight] = useState(0);
  const [barHeight, setBarHeight] = useState(0);

  // Draft state — used only by the mobile modal
  const [draftSortBy, setDraftSortBy] = useState('newest');
  const [draftSelectedCategory, setDraftSelectedCategory] = useState('all');
  const [draftSelectedCondition, setDraftSelectedCondition] = useState('all');
  const [draftHasCourseCode, setDraftHasCourseCode] = useState(false);

  const wasFiltersMenuOpenRef = useRef(false);
  const isMountedRef = useRef(false);
  const scrollPositionRef = useRef(0);
  const shouldPreserveScrollRef = useRef(false);
  const hasRestoredInitialScrollRef = useRef(false);
  const isFirstFilterDepEffectRef = useRef(true);

  const isFromItemPage = location.state?.fromItemPage || false;
  const returningFromBrowseItem =
    typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SCROLL_POSITION_KEY) !== null;

  const savedState = loadFilterState();
  const [searchQuery, setSearchQuery] = useState(savedState?.searchQuery || '');
  const [searchInput, setSearchInput] = useState(savedState?.searchQuery || '');
  const [selectedCategory, setSelectedCategory] = useState(normalizeSavedCategory(savedState?.selectedCategory));
  const [sortBy, setSortBy] = useState(savedState?.sortBy || 'newest');
  const [selectedCondition, setSelectedCondition] = useState(() => {
    const c = savedState?.selectedCondition || 'all';
    return c === 'Used' ? 'all' : c;
  });
  const [hasCourseCode, setHasCourseCode] = useState(savedState?.hasCourseCode || false);
  const [hideMyListings, setHideMyListings] = useState(savedState?.hideMyListings || false);
  const [showOnlyMyListings, setShowOnlyMyListings] = useState(savedState?.showOnlyMyListings || false);
  const [draftHideMyListings, setDraftHideMyListings] = useState(false);
  const [draftShowOnlyMyListings, setDraftShowOnlyMyListings] = useState(false);
  const [categoryFilterNames, setCategoryFilterNames] = useState(FALLBACK_CATEGORY_NAMES);

  const initialPage = isFromItemPage || returningFromBrowseItem ? loadPageState() : 1;
  const [currentPage, setCurrentPage] = useState(initialPage);
  const ITEMS_PER_PAGE = 24;

  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);

  const loadListings = React.useCallback(async ({ q = '', category = selectedCategory } = {}) => {
    setLoadingItems(true);
    try {
      const apiCategory = category === 'all' ? '' : category;
      const data = await searchListings({ q, category: apiCategory });
      setItems(data.map((item) => ({ ...item, createdAt: item.createdAt ? new Date(item.createdAt) : new Date() })));
    } catch (err) {
      console.error('Failed to load listings:', err);
      setItems([]);
    } finally {
      setLoadingItems(false);
    }
  }, [selectedCategory]);

  useEffect(() => {
    loadListings({ q: savedState?.searchQuery || '', category: normalizeSavedCategory(savedState?.selectedCategory) });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return subscribeListingUpdates((patch) => {
      setItems((prev) => applyBrowseListingPatch(prev, patch));
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await fetchCategories();
        if (cancelled || !Array.isArray(rows) || rows.length === 0) return;
        const names = rows
          .map((r) => r.category_name)
          .filter(Boolean)
          .filter((n) => !REMOVED_CATEGORIES.has(n))
          .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        if (names.length) setCategoryFilterNames(names);
      } catch (err) {
        console.error('Failed to load categories:', err);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (selectedCategory === 'all') return;
    if (categoryFilterNames.includes(selectedCategory)) return;
    scrollPositionRef.current = window.scrollY;
    setSelectedCategory('all');
    setCurrentPage(1);
    loadListings({ q: searchQuery, category: 'all' });
  }, [categoryFilterNames, selectedCategory, searchQuery, loadListings]);

  const hasMyListings = !!user && items.some(item => String(item.sellerId) === String(user.id));
  const hasActiveFilters = searchQuery !== '' || selectedCategory !== 'all' || sortBy !== 'newest' || selectedCondition !== 'all' || hasCourseCode || hideMyListings || showOnlyMyListings;
  const hasModalFilters = selectedCategory !== 'all' || sortBy !== 'newest' || selectedCondition !== 'all' || hasCourseCode || hideMyListings || showOnlyMyListings;

  const closeFiltersMenu = React.useCallback(() => {
    setFiltersMenuOpen((open) => {
      if (open) requestAnimationFrame(() => { filtersTriggerRef.current?.focus(); });
      return false;
    });
  }, []);

  const toggleFiltersMenu = React.useCallback(() => {
    setFiltersMenuOpen((open) => {
      if (open) { requestAnimationFrame(() => { filtersTriggerRef.current?.focus(); }); return false; }
      return true;
    });
  }, []);

  // Sync draft state when modal opens
  useLayoutEffect(() => {
    if (filtersMenuOpen && !wasFiltersMenuOpenRef.current) {
      setDraftSortBy(sortBy);
      setDraftSelectedCategory(selectedCategory);
      setDraftSelectedCondition(selectedCondition);
      setDraftHasCourseCode(hasCourseCode);
      setDraftHideMyListings(hideMyListings);
      setDraftShowOnlyMyListings(showOnlyMyListings);
    }
    wasFiltersMenuOpenRef.current = filtersMenuOpen;
  }, [filtersMenuOpen, sortBy, selectedCategory, selectedCondition, hasCourseCode, hideMyListings, showOnlyMyListings]);

  useEffect(() => {
    if (!filtersMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prevOverflow; };
  }, [filtersMenuOpen]);

  useEffect(() => {
    if (!filtersMenuOpen) return undefined;
    const onKeyDown = (e) => { if (e.key === 'Escape') { e.preventDefault(); closeFiltersMenu(); } };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); };
  }, [filtersMenuOpen, closeFiltersMenu]);

  const resetFilters = () => {
    scrollPositionRef.current = window.scrollY;
    setSearchInput('');
    setSearchQuery('');
    setSelectedCategory('all');
    setSortBy('newest');
    setSelectedCondition('all');
    setHasCourseCode(false);
    setHideMyListings(false);
    setShowOnlyMyListings(false);
    closeFiltersMenu();
    setCurrentPage(1);
    loadListings({ q: '', category: 'all' });
  };

  const filteredAndSortedItems = useMemo(() => {
    let filtered = items;

    if (selectedCategory !== 'all') {
      filtered = filtered.filter((item) => {
        if (selectedCategory === 'Learning Materials') return item.category === 'Learning Materials' || item.category === 'Books';
        return item.category === selectedCategory;
      });
    }
    if (selectedCondition !== 'all') {
      filtered = filtered.filter((item) => conditionMatchesFilter(item.condition, selectedCondition));
    }
    if (hasCourseCode) {
      filtered = filtered.filter((item) => item.courseCode && item.courseCode.trim() !== '');
    }
    if (showOnlyMyListings && user) {
      filtered = filtered.filter((item) => String(item.sellerId) === String(user.id));
    } else if (hideMyListings && user) {
      filtered = filtered.filter((item) => String(item.sellerId) !== String(user.id));
    }

    const sorted = [...filtered];
    const hasSearch = searchQuery.trim() !== '';
    if (hasSearch && sortBy === 'newest') return sorted;

    switch (sortBy) {
      case 'newest': sorted.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()); break;
      case 'price-low': sorted.sort((a, b) => a.price - b.price); break;
      case 'price-high': sorted.sort((a, b) => b.price - a.price); break;
      case 'title-asc': sorted.sort((a, b) => (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base' })); break;
      case 'title-desc': sorted.sort((a, b) => (b.title || '').localeCompare(a.title || '', undefined, { sensitivity: 'base' })); break;
    }
    return sorted;
  }, [items, searchQuery, selectedCategory, sortBy, selectedCondition, hasCourseCode, hideMyListings, showOnlyMyListings, user]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedItems.length / ITEMS_PER_PAGE));

  useEffect(() => { saveFilterState({ searchQuery, selectedCategory, sortBy, selectedCondition, hasCourseCode, hideMyListings, showOnlyMyListings }); }, [searchQuery, selectedCategory, sortBy, selectedCondition, hasCourseCode, hideMyListings, showOnlyMyListings]);
  useEffect(() => { savePageState(currentPage); }, [currentPage]);
  useEffect(() => { isMountedRef.current = true; }, []);

  // Measure navbar + bar heights whenever auth state changes (banner+nav row height differs per viewport).
  useLayoutEffect(() => {
    const nav = document.querySelector('nav');
    setNavbarHeight(nav ? nav.offsetHeight : 0);
    if (filtersRef.current) setBarHeight(filtersRef.current.offsetHeight);
  }, [user]);

  // Scroll listener: flip the bar to fixed once the sentinel crosses the navbar bottom.
  useEffect(() => {
    const checkSticky = () => {
      if (!sentinelRef.current) return;
      const nav = document.querySelector('nav');
      const navH = nav ? nav.offsetHeight : navbarHeight;
      setIsBarFixed(sentinelRef.current.getBoundingClientRect().top < navH);
    };
    checkSticky();
    window.addEventListener('scroll', checkSticky, { passive: true });
    window.addEventListener('resize', checkSticky, { passive: true });
    return () => {
      window.removeEventListener('scroll', checkSticky);
      window.removeEventListener('resize', checkSticky);
    };
  }, [navbarHeight]);

  useLayoutEffect(() => {
    if (loadingItems || hasRestoredInitialScrollRef.current) return;
    const savedPosition = sessionStorage.getItem(SCROLL_POSITION_KEY);
    if (savedPosition) {
      const y = Number.isNaN(parseInt(savedPosition, 10)) ? 0 : parseInt(savedPosition, 10);
      const apply = () => window.scrollTo(0, y);
      apply();
      let innerRaf;
      const outerRaf = requestAnimationFrame(() => {
        apply();
        innerRaf = requestAnimationFrame(() => { apply(); sessionStorage.removeItem(SCROLL_POSITION_KEY); hasRestoredInitialScrollRef.current = true; });
      });
      return () => { cancelAnimationFrame(outerRaf); if (innerRaf != null) cancelAnimationFrame(innerRaf); };
    }
    if (!isFromItemPage && !returningFromBrowseItem) window.scrollTo(0, 0);
    hasRestoredInitialScrollRef.current = true;
  }, [loadingItems, isFromItemPage, returningFromBrowseItem]);

  useEffect(() => {
    if (isFirstFilterDepEffectRef.current) { isFirstFilterDepEffectRef.current = false; return; }
    if (isMountedRef.current) shouldPreserveScrollRef.current = true;
  }, [searchQuery, selectedCategory, sortBy, selectedCondition, hasCourseCode, hideMyListings, showOnlyMyListings]);

  useLayoutEffect(() => {
    if (shouldPreserveScrollRef.current) { window.scrollTo(0, scrollPositionRef.current); shouldPreserveScrollRef.current = false; }
  });

  useEffect(() => {
    if (loadingItems) return;
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [totalPages, currentPage, loadingItems]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    window.scrollTo(0, 0);
  };

  const handleBackToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const handleSearchChange = (e) => setSearchInput(e.target.value);

  const handleCategoryChange = React.useCallback((value) => {
    scrollPositionRef.current = window.scrollY;
    setSelectedCategory(value);
    setCurrentPage(1);
    loadListings({ q: searchQuery, category: value });
  }, [loadListings, searchQuery]);

  const handleSortChange = React.useCallback((value) => {
    scrollPositionRef.current = window.scrollY;
    setSortBy(value);
    setCurrentPage(1);
  }, []);

  const handleConditionChange = React.useCallback((value) => {
    scrollPositionRef.current = window.scrollY;
    setSelectedCondition(value);
    setCurrentPage(1);
  }, []);

  const handleCourseCodeChange = React.useCallback((checked) => {
    scrollPositionRef.current = window.scrollY;
    setHasCourseCode(checked);
    setCurrentPage(1);
  }, []);

  const handleHideMyListingsChange = React.useCallback((checked) => {
    scrollPositionRef.current = window.scrollY;
    if (checked) setShowOnlyMyListings(false);
    setHideMyListings(checked);
    setCurrentPage(1);
  }, []);

  const handleShowOnlyMyListingsChange = React.useCallback((checked) => {
    scrollPositionRef.current = window.scrollY;
    if (checked) setHideMyListings(false);
    setShowOnlyMyListings(checked);
    setCurrentPage(1);
  }, []);

  // Apply mobile modal draft state
  const handleShowFilterResults = React.useCallback(() => {
    scrollPositionRef.current = window.scrollY;
    setSortBy(draftSortBy);
    setSelectedCondition(draftSelectedCondition);
    setHasCourseCode(draftHasCourseCode);
    setHideMyListings(draftHideMyListings);
    setShowOnlyMyListings(draftShowOnlyMyListings);
    setCurrentPage(1);
    if (draftSelectedCategory !== selectedCategory) {
      setSelectedCategory(draftSelectedCategory);
      loadListings({ q: searchQuery, category: draftSelectedCategory });
    } else {
      setSelectedCategory(draftSelectedCategory);
    }
    closeFiltersMenu();
  }, [draftSortBy, draftSelectedCategory, draftSelectedCondition, draftHasCourseCode, draftHideMyListings, draftShowOnlyMyListings, selectedCategory, searchQuery, loadListings, closeFiltersMenu]);

  const draftModalFiltersAreDefault = draftSortBy === 'newest' && draftSelectedCategory === 'all' && draftSelectedCondition === 'all' && !draftHasCourseCode && !draftHideMyListings && !draftShowOnlyMyListings;

  const handleResetFiltersMenuToDefaults = React.useCallback(() => {
    scrollPositionRef.current = window.scrollY;
    setDraftSortBy('newest');
    setDraftSelectedCategory('all');
    setDraftSelectedCondition('all');
    setDraftHasCourseCode(false);
    setDraftHideMyListings(false);
    setDraftShowOnlyMyListings(false);
    setSortBy('newest');
    setSelectedCondition('all');
    setHasCourseCode(false);
    setHideMyListings(false);
    setShowOnlyMyListings(false);
    setCurrentPage(1);
    if (selectedCategory !== 'all') {
      setSelectedCategory('all');
      loadListings({ q: searchQuery, category: 'all' });
    } else {
      setSelectedCategory('all');
    }
    closeFiltersMenu();
  }, [selectedCategory, searchQuery, loadListings, closeFiltersMenu]);

  const dismissFilterTag = React.useCallback((type) => {
    if (type === 'sort') handleSortChange('newest');
    else if (type === 'category') handleCategoryChange('all');
    else if (type === 'condition') handleConditionChange('all');
    else if (type === 'courseCode') handleCourseCodeChange(false);
    else if (type === 'hideMyListings') handleHideMyListingsChange(false);
    else if (type === 'showOnlyMyListings') handleShowOnlyMyListingsChange(false);
    else if (type === 'search') {
      scrollPositionRef.current = window.scrollY;
      setSearchInput('');
      setSearchQuery('');
      setCurrentPage(1);
      loadListings({ q: '', category: selectedCategory });
    }
  }, [handleSortChange, handleCategoryChange, handleConditionChange, handleCourseCodeChange, handleHideMyListingsChange, handleShowOnlyMyListingsChange, selectedCategory, loadListings]);

  const activeFilterTags = useMemo(() => {
    const tags = [];
    const q = searchQuery.trim();
    if (q !== '') tags.push({ key: 'search', type: 'search', label: `Search: ${q}`, ariaLabel: 'Remove search filter' });
    if (sortBy !== 'newest') tags.push({ key: 'sort', type: 'sort', label: `Sort: ${SORT_LABEL_BY_VALUE.get(sortBy) ?? sortBy}`, ariaLabel: 'Remove sort filter' });
    if (selectedCategory !== 'all') tags.push({ key: 'category', type: 'category', label: `Category: ${selectedCategory}`, ariaLabel: 'Remove category filter' });
    if (hasCourseCode) tags.push({ key: 'courseCode', type: 'courseCode', label: 'Has Course Code', ariaLabel: 'Remove course code filter' });
    if (hideMyListings) tags.push({ key: 'hideMyListings', type: 'hideMyListings', label: 'Hide my Listings', ariaLabel: 'Remove hide my listings filter' });
    if (showOnlyMyListings) tags.push({ key: 'showOnlyMyListings', type: 'showOnlyMyListings', label: 'My Listings only', ariaLabel: 'Remove show only my listings filter' });
    if (selectedCondition !== 'all') tags.push({ key: 'condition', type: 'condition', label: `Condition: ${selectedCondition}`, ariaLabel: 'Remove condition filter' });
    return tags;
  }, [searchQuery, sortBy, selectedCategory, hasCourseCode, hideMyListings, showOnlyMyListings, selectedCondition]);

  const handleSearchSubmit = () => {
    const trimmedQuery = searchInput.trim();
    scrollPositionRef.current = window.scrollY;
    setSearchQuery(trimmedQuery);
    setCurrentPage(1);
    loadListings({ q: trimmedQuery, category: selectedCategory });
  };

  const handleHeroSearchSubmit = () => {
    handleSearchSubmit();
    setTimeout(() => {
      const target = sentinelRef.current || filtersRef.current;
      if (target) {
        const nav = document.querySelector('nav');
        const navH = nav ? nav.offsetHeight : 100;
        const elementTop = target.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: elementTop - navH, behavior: 'smooth' });
      }
    }, 50);
  };

  // Compute sidebar max-height so it can scroll independently
  const sidebarMaxHeight = `calc(100vh - ${navbarHeight + barHeight + 16}px)`;

  return (
    <div className="min-h-screen">
      {/* Hero — non-logged-in */}
      {!user && (
        <div className="bg-gradient-to-br from-[#442C8B] via-[#3a2478] to-[#2E1D6A] text-white py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <p className="text-lg text-purple-100 mb-3">
              Buy and sell textbooks, electronics, furniture, and more within the SFSU community
            </p>
            <div className="mb-4 mx-auto w-full max-w-[600px]">
              <div className="flex overflow-hidden rounded-full bg-white shadow-sm">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search items…"
                    value={searchInput}
                    onChange={handleSearchChange}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleHeroSearchSubmit(); }}
                    className="h-11 w-full border-0 bg-transparent pl-10 pr-2 text-gray-900 placeholder:text-gray-400 outline-none text-sm"
                  />
                </div>
                <button type="button" onClick={handleHeroSearchSubmit} className="shrink-0 my-1 mr-1 rounded-full border-2 border-[#DCAE27] bg-[#DCAE27] px-5 text-sm font-semibold text-black hover:bg-[#c9a020] hover:border-[#c9a020] transition-colors">
                  Search
                </button>
              </div>
            </div>
            <h2 className="text-xl md:text-2xl font-bold mb-3">Built for Gators</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
              <div className="bg-white/10 backdrop-blur-sm border border-[#DCAE27]/50 rounded-lg px-5 py-4 text-center h-full">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-2">
                  <GraduationCap className="h-5 w-5 text-[#DCAE27]" aria-hidden="true" />
                </div>
                <h3 className="font-semibold text-sm mb-1">SFSU Students Only</h3>
                <p className="text-purple-100 text-sm">Sign in with your @sfsu.edu email to buy and sell with fellow Gators.</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm border border-[#DCAE27]/50 rounded-lg px-5 py-4 text-center h-full">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-2">
                  <BookOpen className="h-5 w-5 text-[#DCAE27]" aria-hidden="true" />
                </div>
                <h3 className="font-semibold text-sm mb-1">Course-Specific Matching</h3>
                <p className="text-purple-100 text-sm">Find textbooks by course code — perfect for your classes.</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm border border-[#DCAE27]/50 rounded-lg px-5 py-4 text-center h-full">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-2">
                  <MapPin className="h-5 w-5 text-[#DCAE27]" aria-hidden="true" />
                </div>
                <h3 className="font-semibold text-sm mb-1">Campus Locations</h3>
                <p className="text-purple-100 text-sm">Meet up in designated Internet Sale Safety Zones around campus.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Browse header — logged-in */}
      {user && (
        <div className="bg-gradient-to-r from-[#442C8B] to-[#2E1D6A] text-white shadow-lg">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
            <h1 className="text-3xl font-bold tracking-tight">Browse Listings</h1>
            <p className="text-[#B1A5D0] text-sm mt-0.5">Find textbooks, electronics, furniture, and more from fellow Gators</p>
          </div>
        </div>
      )}

      {/* Sentinel — zero-height marker at the bar's natural position */}
      <div ref={sentinelRef} />
      {/* Spacer — holds the layout height when the bar is lifted to fixed */}
      {isBarFixed && <div aria-hidden="true" style={{ height: barHeight }} />}

      {/* Search + filter bar */}
      <div
        ref={filtersRef}
        className="z-30 bg-white border-b-2 border-[#DCAE27] shadow-sm py-2"
        style={isBarFixed ? { position: 'fixed', top: navbarHeight, left: 0, right: 0 } : {}}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            {/* Mobile-only Filters button + modal */}
            <div className="md:hidden relative shrink-0">
              <Button
                ref={filtersTriggerRef}
                type="button"
                variant="outline"
                aria-expanded={filtersMenuOpen}
                aria-haspopup="dialog"
                aria-label={hasModalFilters ? 'Open filters (some filters are on)' : 'Open filters'}
                onClick={toggleFiltersMenu}
                className="justify-center gap-2"
              >
                <Filter className="size-4 shrink-0 text-gray-700" aria-hidden />
                <span>Filters</span>
                {hasModalFilters && <span className="size-2 shrink-0 rounded-full bg-orange-400" aria-hidden />}
              </Button>
              {filtersMenuOpen && (
                <>
                  <button type="button" tabIndex={-1} aria-hidden className="fixed inset-0 z-[60] cursor-default bg-black/50" onClick={closeFiltersMenu} />
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Filters"
                    className="fixed inset-0 z-[70] flex max-h-[100dvh] flex-col overflow-hidden rounded-none border-0 bg-white shadow-xl"
                  >
                    <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3">
                      <h2 className="text-base font-semibold text-gray-900">Filters</h2>
                      <button type="button" onClick={closeFiltersMenu} className="rounded-md p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900" aria-label="Close filters">
                        <X className="size-5" aria-hidden />
                      </button>
                    </div>
                    <div className={cn(filtersMenuScrollbarClassName, 'min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-4')}>
                      <FilterPanel
                        sortBy={draftSortBy} onSortChange={setDraftSortBy}
                        category={draftSelectedCategory} onCategoryChange={setDraftSelectedCategory}
                        condition={draftSelectedCondition} onConditionChange={setDraftSelectedCondition}
                        hasCourseCode={draftHasCourseCode} onHasCourseCodeChange={setDraftHasCourseCode}
                        hideMyListings={draftHideMyListings} onHideMyListingsChange={setDraftHideMyListings}
                        showOnlyMyListings={draftShowOnlyMyListings} onShowOnlyMyListingsChange={setDraftShowOnlyMyListings}
                        hasMyListings={hasMyListings} user={user}
                        categories={categoryFilterNames}
                      />
                    </div>
                    <div className="shrink-0 border-t border-gray-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                      <div className="flex flex-col gap-2">
                        <Button type="button" variant="ghost" className="w-full text-gray-600 hover:text-gray-900" disabled={draftModalFiltersAreDefault} onClick={handleResetFiltersMenuToDefaults}>
                          Reset to defaults
                        </Button>
                        <Button type="button" className="w-full bg-[#442C8B] text-white hover:bg-[#2E1D6A]" onClick={handleShowFilterResults}>
                          Show results
                        </Button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Search pill — logged-in only (non-logged-in uses hero search) */}
            {user && (
              <div className="flex-1 flex justify-center">
                <div className="w-full max-w-[600px]">
                  <div className="flex overflow-hidden rounded-full border border-gray-200 bg-white shadow-sm">
                    <div className="relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search by title, description, or course code…"
                        value={searchInput}
                        onChange={handleSearchChange}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSearchSubmit(); }}
                        className="h-11 w-full border-0 bg-transparent pl-10 pr-2 text-gray-900 placeholder:text-gray-400 outline-none text-sm"
                      />
                    </div>
                    <button type="button" onClick={handleSearchSubmit} className="shrink-0 my-1 mr-1 rounded-full border-2 border-[#DCAE27] bg-[#DCAE27] px-5 text-sm font-semibold text-black hover:bg-[#c9a020] hover:border-[#c9a020] transition-colors">
                      Search
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Filter tags + item count row — fixed height so bar never shifts */}
          <div className="mt-1.5 h-8 flex items-center gap-2 overflow-x-auto">
            {activeFilterTags.map((tag) => (
              <Button
                key={tag.key}
                type="button"
                variant="outline"
                size="sm"
                aria-label={tag.ariaLabel}
                onClick={() => dismissFilterTag(tag.type)}
                className="max-w-full shrink-0 justify-between gap-1.5 px-2.5 text-sm sm:max-w-[min(100%,14rem)] border-[#DCAE27] bg-[#DCAE27]/10 text-[#5a3a00] hover:bg-[#DCAE27]/20"
              >
                <span className="min-w-0 truncate text-left font-normal">{tag.label}</span>
                <X className="size-4 shrink-0 opacity-70" aria-hidden />
              </Button>
            ))}
            {hasActiveFilters && (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters} aria-label="Reset all" className="shrink-0 text-sm">
                <X className="h-4 w-4 mr-1 shrink-0" />
                Reset All
              </Button>
            )}
            <span className="ml-auto shrink-0 whitespace-nowrap text-sm text-gray-500">
              {filteredAndSortedItems.length} {filteredAndSortedItems.length === 1 ? 'item' : 'items'}
            </span>
          </div>
        </div>
      </div>

      {/* Main content: sidebar + grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex gap-6 items-start">

          {/* Desktop sidebar — sticky; filter content scrolls independently */}
          <aside
            className="hidden md:block w-[250px] shrink-0 sticky self-start"
            style={{ top: navbarHeight + barHeight }}
          >
            <div className="rounded-xl bg-[#e8e2f5] p-3">
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-xs font-bold text-[#442C8B] uppercase tracking-widest">Filters</h2>
                {hasModalFilters && (
                  <button type="button" onClick={resetFilters} className="text-xs text-gray-500 hover:text-[#442C8B] transition-colors">
                    Reset
                  </button>
                )}
              </div>
              <FilterPanel
                sortBy={sortBy} onSortChange={handleSortChange}
                category={selectedCategory} onCategoryChange={handleCategoryChange}
                condition={selectedCondition} onConditionChange={handleConditionChange}
                hasCourseCode={hasCourseCode} onHasCourseCodeChange={handleCourseCodeChange}
                hideMyListings={hideMyListings} onHideMyListingsChange={handleHideMyListingsChange}
                showOnlyMyListings={showOnlyMyListings} onShowOnlyMyListingsChange={handleShowOnlyMyListingsChange}
                hasMyListings={hasMyListings} user={user}
                categories={categoryFilterNames}
                scrollable
                scrollMaxHeight={sidebarMaxHeight}
              />
            </div>
          </aside>

          {/* Items grid */}
          <div ref={itemsGridRef} className="flex-1 min-w-0">
            {loadingItems ? (
              <div className="text-center py-16">
                <p className="text-gray-600">Loading listings…</p>
              </div>
            ) : filteredAndSortedItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {filteredAndSortedItems
                  .slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)
                  .map((item) => <ItemCard key={item.id} item={item} />)}
              </div>
            ) : (
              <div className="text-center py-16">
                <Filter className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No items found</h3>
                <p className="text-gray-600">Try adjusting your search or filter criteria</p>
              </div>
            )}

            {/* Pagination */}
            {filteredAndSortedItems.length > ITEMS_PER_PAGE && (
              <div className="mt-6">
                <div className="flex items-center justify-center">
                  <Button variant="outline" size="sm" onClick={() => handlePageChange(Math.max(currentPage - 1, 1))} disabled={currentPage === 1}>
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <p className="mx-4 text-sm text-gray-600">Page {currentPage} of {totalPages}</p>
                  <Button variant="outline" size="sm" onClick={() => handlePageChange(Math.min(currentPage + 1, totalPages))} disabled={currentPage === totalPages}>
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-6">
                  <button type="button" onClick={handleBackToTop} className="w-full rounded-md border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50">
                    Back to top
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
