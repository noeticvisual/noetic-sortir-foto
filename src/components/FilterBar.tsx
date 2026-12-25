import React, { useState } from 'react';
import {
  Check,
  Heart,
  MessageSquare,
  Search,
  Grid3X3,
  Grid2X2,
  LayoutGrid,
  ArrowUpDown,
  X,
  BookOpen,
  LayoutList
} from 'lucide-react';
import { FilterCategory, SortOption, ViewMode, GalleryLayoutMode } from '../types';

interface FilterBarProps {
  currentFilter: FilterCategory;
  onFilterChange: (filter: FilterCategory) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  currentSort: SortOption;
  onSortChange: (sort: SortOption) => void;
  gridDensity: 'normal' | 'compact' | 'large';
  onGridDensityChange: (density: 'normal' | 'compact' | 'large') => void;
  layoutMode: GalleryLayoutMode;
  onLayoutModeChange: (mode: 'editorial' | 'grid') => void;
  onOpenAlbum: () => void;
  counts: {
    all: number;
    selected: number;
    notes: number;
    favorite: number;
    unselected: number;
  };
  viewMode: ViewMode;
  onSelectAll?: () => void;
  onClearAll?: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  currentFilter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  currentSort,
  onSortChange,
  gridDensity,
  onGridDensityChange,
  layoutMode,
  onLayoutModeChange,
  onOpenAlbum,
  counts,
  viewMode,
  onSelectAll,
  onClearAll
}) => {
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  const cycleMobileDensity = () => {
    if (gridDensity === 'normal') onGridDensityChange('compact');
    else if (gridDensity === 'compact') onGridDensityChange('large');
    else onGridDensityChange('normal');
  };

  const showMobileDrawer = mobileToolsOpen || searchQuery.trim().length > 0;

  return (
    <div className="bg-[#08080A]/95 border-b border-white/[0.08] sticky top-0 z-30 py-2 px-3 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto flex flex-col gap-2">
        {/* Primary Row: Filter Tabs + Mobile Quick Buttons / Desktop Controls */}
        <div className="flex items-center justify-between gap-2">
          {/* Left: Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none text-xs min-w-0">
            <button
              onClick={() => onFilterChange('all')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                currentFilter === 'all'
                  ? 'bg-[#111114] text-[#C5A059] border border-[#C5A059]/40'
                  : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span>Semua</span>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                {counts.all}
              </span>
            </button>

            <button
              onClick={() => onFilterChange('selected')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                currentFilter === 'selected'
                  ? 'bg-[#111114] text-[#C5A059] border border-[#C5A059]/40'
                  : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Dipilih</span>
              <span className="text-[11px] font-mono tabular-nums text-[#C5A059]">
                {counts.selected}
              </span>
            </button>

            <button
              onClick={() => onFilterChange('favorite')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                currentFilter === 'favorite'
                  ? 'bg-[#111114] text-[#C5A059] border border-[#C5A059]/40'
                  : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Heart className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Favorit</span>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                {counts.favorite}
              </span>
            </button>

            <button
              onClick={() => onFilterChange('notes')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                currentFilter === 'notes'
                  ? 'bg-[#111114] text-[#C5A059] border border-[#C5A059]/40'
                  : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-neutral-400" />
              <span>Catatan</span>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                {counts.notes}
              </span>
            </button>

            <button
              onClick={() => onFilterChange('unselected')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                currentFilter === 'unselected'
                  ? 'bg-[#111114] text-[#C5A059] border border-[#C5A059]/40'
                  : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span>Belum</span>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                {counts.unselected}
              </span>
            </button>
          </div>

          {/* Mobile Quick Action Buttons (< md) */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAlbum}
              className="px-2.5 py-2 rounded-lg bg-[#C5A059]/15 border border-[#C5A059]/40 text-[#C5A059] flex items-center gap-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-studio"
              title="Buka tampilan Buku Album"
              aria-label="Buka mode album"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Album</span>
            </button>

            <button
              type="button"
              onClick={() => onLayoutModeChange(layoutMode === 'editorial' ? 'grid' : 'editorial')}
              className="px-2 py-2 rounded-lg bg-[#111114] border border-white/[0.08] text-neutral-200 flex items-center gap-1 text-[11px] whitespace-nowrap shrink-0 transition-studio"
              title={layoutMode === 'editorial' ? 'Ubah ke tampilan Grid rapat' : 'Ubah ke tampilan Editorial'}
              aria-label="Ganti tata letak galeri"
            >
              {layoutMode === 'editorial' ? (
                <Grid3X3 className="w-3.5 h-3.5 text-[#C5A059]" />
              ) : (
                <LayoutList className="w-3.5 h-3.5 text-[#C5A059]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileToolsOpen(prev => !prev)}
              className={`p-2 rounded-lg border transition-studio ${
                showMobileDrawer
                  ? 'bg-[#C5A059]/15 border-[#C5A059]/40 text-[#C5A059]'
                  : 'bg-[#111114] border-white/[0.08] text-neutral-300'
              }`}
              title="Cari & Urutkan Foto"
              aria-label="Cari dan urutkan foto"
            >
              <Search className="w-4 h-4" />
            </button>

            {layoutMode === 'grid' && (
              <button
                type="button"
                onClick={cycleMobileDensity}
                className="px-2 py-2 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center gap-1 text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 transition-studio"
                title="Ubah jumlah kolom foto di layar"
              >
                {gridDensity === 'compact' ? (
                  <>
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>3x</span>
                  </>
                ) : gridDensity === 'large' ? (
                  <>
                    <Grid2X2 className="w-3.5 h-3.5" />
                    <span>1x</span>
                  </>
                ) : (
                  <>
                    <Grid3X3 className="w-3.5 h-3.5" />
                    <span>2x</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Desktop Controls (md+) */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {/* Search Box */}
            <div className="relative w-52 lg:w-56">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari nama file foto..."
                className="w-full bg-[#111114] border border-white/[0.08] focus:border-[#C5A059] rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder-neutral-500 focus:outline-none transition-studio font-sans"
              />
              {searchQuery && (
                <button
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Sort Dropdown */}
            <div className="relative">
              <select
                value={currentSort}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="appearance-none bg-[#111114] border border-white/[0.08] hover:border-white/[0.15] text-neutral-300 text-xs rounded-lg px-3 py-1.5 pr-7 focus:outline-none focus:border-[#C5A059] transition-studio cursor-pointer"
              >
                <option value="default">Urutan Asli</option>
                <option value="name-asc">Nama (A - Z)</option>
                <option value="name-desc">Nama (Z - A)</option>
                <option value="selected-first">Dipilih Dulu</option>
                <option value="notes-first">Ada Catatan Dulu</option>
              </select>
              <ArrowUpDown className="w-3 h-3 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-500" />
            </div>

            {/* Layout Mode Switcher: Editorial | Grid | Album */}
            <div className="flex items-center gap-0.5 bg-[#111114] border border-white/[0.08] p-0.5 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => onLayoutModeChange('editorial')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-studio whitespace-nowrap ${
                  layoutMode === 'editorial'
                    ? 'bg-white/[0.09] text-[#C5A059]'
                    : 'text-neutral-400 hover:text-white'
                }`}
                title="Tata letak majalah editorial mengikuti rasio asli foto"
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Editorial</span>
              </button>
              <button
                type="button"
                onClick={() => onLayoutModeChange('grid')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-studio whitespace-nowrap ${
                  layoutMode === 'grid'
                    ? 'bg-white/[0.09] text-[#C5A059]'
                    : 'text-neutral-400 hover:text-white'
                }`}
                title="Tata letak grid rapi untuk kurasi cepat"
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Grid</span>
              </button>
              <button
                type="button"
                onClick={onOpenAlbum}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 text-[#C5A059] hover:bg-[#C5A059]/15 transition-studio whitespace-nowrap"
                title="Buka pengalaman membalik halaman seperti buku album"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Album</span>
              </button>
            </div>

            {/* Grid Density Controls (shown only in Grid layout) */}
            {layoutMode === 'grid' && (
              <div className="flex items-center gap-0.5 bg-[#111114] border border-white/[0.08] p-0.5 rounded-lg">
                <button
                  onClick={() => onGridDensityChange('large')}
                  className={`p-1.5 rounded-md transition-studio ${
                    gridDensity === 'large'
                      ? 'bg-white/[0.08] text-[#C5A059]'
                      : 'text-neutral-500 hover:text-white'
                  }`}
                  title="Tampilan Besar"
                >
                  <Grid2X2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onGridDensityChange('normal')}
                  className={`p-1.5 rounded-md transition-studio ${
                    gridDensity === 'normal'
                      ? 'bg-white/[0.08] text-[#C5A059]'
                      : 'text-neutral-500 hover:text-white'
                  }`}
                  title="Tampilan Standar"
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onGridDensityChange('compact')}
                  className={`p-1.5 rounded-md transition-studio ${
                    gridDensity === 'compact'
                      ? 'bg-white/[0.08] text-[#C5A059]'
                      : 'text-neutral-500 hover:text-white'
                  }`}
                  title="Tampilan Rapat"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Admin Batch Actions */}
            {viewMode === 'admin' && onSelectAll && onClearAll && (
              <div className="hidden lg:flex items-center gap-2 pl-1">
                <div className="h-4 w-px bg-white/[0.08]" />
                <button
                  onClick={onSelectAll}
                  className="text-[11px] text-neutral-400 hover:text-[#C5A059] transition-studio whitespace-nowrap"
                >
                  Pilih Semua
                </button>
                <span className="text-neutral-700">·</span>
                <button
                  onClick={onClearAll}
                  className="text-[11px] text-neutral-400 hover:text-rose-400 transition-studio whitespace-nowrap"
                >
                  Reset
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Mobile Search & Sort Drawer (< md) */}
        {showMobileDrawer && (
          <div className="flex md:hidden items-center gap-2 pt-1.5 border-t border-white/[0.06]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari nama file..."
                className="w-full bg-[#111114] border border-white/[0.08] focus:border-[#C5A059] rounded-lg pl-9 pr-8 py-1.5 text-base sm:text-xs text-white placeholder-neutral-500 focus:outline-none transition-studio font-sans"
              />
              {searchQuery && (
                <button
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="relative shrink-0">
              <select
                value={currentSort}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="appearance-none bg-[#111114] border border-white/[0.08] text-neutral-200 text-xs rounded-lg px-3 py-2 pr-7 focus:outline-none focus:border-[#C5A059]"
              >
                <option value="default">Urutan Asli</option>
                <option value="name-asc">A - Z</option>
                <option value="name-desc">Z - A</option>
                <option value="selected-first">Dipilih</option>
                <option value="notes-first">Catatan</option>
              </select>
              <ArrowUpDown className="w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-500" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
