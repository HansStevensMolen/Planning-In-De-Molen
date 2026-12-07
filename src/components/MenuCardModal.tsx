import React, { useMemo, useState } from 'react';
import {
  Clock,
  Info,
  MapPin,
  Phone,
  Search,
  UtensilsCrossed,
  Wine,
  X
} from 'lucide-react';
import {
  MENU_RESTAURANT_INFO,
  MENU_SECTIONS,
  MenuGroup
} from '../data/menuData';

interface MenuCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialView?: 'all' | MenuGroup | 'info';
}

export default function MenuCardModal({
  isOpen,
  onClose,
  initialView = 'all'
}: MenuCardModalProps) {
  const [activeGroup, setActiveGroup] = useState<'all' | MenuGroup | 'info'>(initialView);
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleSections = useMemo(() => {
    if (activeGroup === 'info') return [];

    return MENU_SECTIONS.filter((section) => {
      if (activeGroup !== 'all' && section.group !== activeGroup) return false;
      if (selectedSectionId !== 'all' && !normalizedQuery && section.id !== selectedSectionId) {
        return false;
      }
      return true;
    })
      .map((section) => {
        if (!normalizedQuery) return section;
        const sectionMatches =
          section.title.toLowerCase().includes(normalizedQuery) ||
          (section.subtitle || '').toLowerCase().includes(normalizedQuery);
        if (sectionMatches) return section;

        const matchingItems = section.items.filter(
          (item) =>
            item.name.toLowerCase().includes(normalizedQuery) ||
            (item.note || '').toLowerCase().includes(normalizedQuery) ||
            (item.abv || '').toLowerCase().includes(normalizedQuery) ||
            (item.price || '').toLowerCase().includes(normalizedQuery)
        );
        return { ...section, items: matchingItems };
      })
      .filter((section) => section.items.length > 0);
  }, [activeGroup, selectedSectionId, normalizedQuery]);

  const sidebarSections = useMemo(() => {
    if (activeGroup === 'info') return [];
    return MENU_SECTIONS.filter((s) => activeGroup === 'all' || s.group === activeGroup);
  }, [activeGroup]);

  const totalMatchingItems = useMemo(
    () => visibleSections.reduce((acc, s) => acc + s.items.length, 0),
    [visibleSections]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Menukaart en Drankenkaart Eet-Staminée In De Molen"
    >
      <div className="bg-white w-full sm:max-w-5xl h-[92dvh] sm:h-[88vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight truncate">
              Menukaart &amp; Drankenkaart
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {MENU_RESTAURANT_INFO.name} · {MENU_RESTAURANT_INFO.address} · Keuken {MENU_RESTAURANT_INFO.kitchenHours}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Sluit menukaart"
            className="w-10 h-10 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setActiveGroup('all');
                setSelectedSectionId('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeGroup === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Volledige kaart
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveGroup('eten');
                setSelectedSectionId('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeGroup === 'eten'
                  ? 'bg-white text-orange-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UtensilsCrossed size={13} />
              <span>Eten</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveGroup('dranken');
                setSelectedSectionId('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeGroup === 'dranken'
                  ? 'bg-white text-amber-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wine size={13} />
              <span>Dranken &amp; Bieren</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveGroup('info');
                setSelectedSectionId('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeGroup === 'info'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Info size={13} />
              <span>Info &amp; Uren</span>
            </button>
          </div>

          {activeGroup !== 'info' && (
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Zoek gerecht, bier, wijn of prijs..."
                className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Wis zoekopdracht"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Body: Sidebar + Main Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {activeGroup !== 'info' && (
            <aside className="md:w-60 md:border-r border-b md:border-b-0 border-slate-200 bg-slate-50/40 shrink-0 overflow-x-auto md:overflow-y-auto">
              <div className="flex md:flex-col gap-1 p-2.5 md:p-3">
                <button
                  type="button"
                  onClick={() => setSelectedSectionId('all')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold text-left transition cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-between gap-2 ${
                    selectedSectionId === 'all' && !normalizedQuery
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>Alle rubrieken</span>
                  <span className="text-[11px] opacity-70 tabular-nums">{sidebarSections.length}</span>
                </button>

                {sidebarSections.map((sec) => {
                  const isActive = selectedSectionId === sec.id && !normalizedQuery;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        setSelectedSectionId(sec.id);
                        setSearchQuery('');
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-medium text-left transition cursor-pointer whitespace-nowrap md:whitespace-normal shrink-0 flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-orange-600 text-white font-semibold'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="truncate">{sec.title}</span>
                      <span className="text-[11px] opacity-65 tabular-nums shrink-0">
                        {sec.items.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>
          )}

          <div className="flex-1 overflow-y-auto p-5 sm:p-6">
            {activeGroup === 'info' ? (
              <div className="max-w-2xl space-y-8">
                <section className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900">
                    Welkom bij {MENU_RESTAURANT_INFO.name}
                  </h3>
                  <div className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
                    {MENU_RESTAURANT_INFO.welcomeParagraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </section>

                <section className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Clock size={14} className="text-orange-600" />
                      <span>Openingsuren</span>
                    </h4>
                    <dl className="divide-y divide-slate-100 text-xs">
                      {MENU_RESTAURANT_INFO.openingHours.map((row) => (
                        <div key={row.days} className="py-1.5 flex items-center justify-between gap-4">
                          <dt className="text-slate-600">{row.days}</dt>
                          <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                            {row.hours}
                          </dd>
                        </div>
                      ))}
                      <div className="py-2 flex items-center justify-between gap-4">
                        <dt className="font-semibold text-orange-700">Keuken</dt>
                        <dd className="font-mono font-semibold text-orange-800 tabular-nums">
                          {MENU_RESTAURANT_INFO.kitchenHours}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <MapPin size={14} className="text-orange-600" />
                      <span>Contact &amp; Gegevens</span>
                    </h4>
                    <div className="space-y-1.5 text-xs text-slate-700">
                      <p className="font-semibold text-slate-900">{MENU_RESTAURANT_INFO.name}</p>
                      <p>{MENU_RESTAURANT_INFO.address}</p>
                      <p className="flex items-center gap-1.5 font-mono tabular-nums">
                        <Phone size={12} className="text-slate-400" />
                        <span>{MENU_RESTAURANT_INFO.phone}</span>
                      </p>
                      <p>{MENU_RESTAURANT_INFO.email}</p>
                      <p className="text-slate-500">{MENU_RESTAURANT_INFO.facebook}</p>
                      <p className="text-slate-500 pt-1">BTW nr. {MENU_RESTAURANT_INFO.vat}</p>
                    </div>
                  </div>
                </section>

                <section className="pt-6 border-t border-slate-200 space-y-2.5">
                  <h4 className="text-xs font-bold text-slate-900">
                    Praktische afspraken uit de kaart
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                    {MENU_RESTAURANT_INFO.houseRules.map((rule, idx) => (
                      <li key={idx}>{rule}</li>
                    ))}
                  </ul>
                </section>
              </div>
            ) : visibleSections.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-800">
                  Geen items gevonden voor &ldquo;{searchQuery}&rdquo;
                </p>
                <p className="text-xs text-slate-500">
                  Probeer een andere zoekterm of wis het filter om de volledige kaart te bekijken.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedSectionId('all');
                    setActiveGroup('all');
                  }}
                  className="mt-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
                >
                  Toon volledige kaart
                </button>
              </div>
            ) : (
              <div className="space-y-8">
                {normalizedQuery && (
                  <div className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-900 tabular-nums">{totalMatchingItems}</span>{' '}
                    {totalMatchingItems === 1 ? 'resultaat' : 'resultaten'} gevonden in{' '}
                    <span className="font-semibold text-slate-900 tabular-nums">{visibleSections.length}</span>{' '}
                    {visibleSections.length === 1 ? 'rubriek' : 'rubrieken'}
                  </div>
                )}

                {visibleSections.map((section) => (
                  <section key={section.id} className="space-y-3">
                    <div className="flex items-baseline justify-between gap-4 pb-2 border-b border-slate-200">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900 tracking-tight">
                          {section.title}
                        </h3>
                        <span className="text-xs text-slate-400">
                          {section.group === 'eten' ? 'Eten' : 'Dranken'}
                          {section.subtitle ? ` · ${section.subtitle}` : ''}
                        </span>
                      </div>
                      {section.sectionPrice && (
                        <span className="font-mono text-sm font-bold text-orange-700 tabular-nums shrink-0">
                          {section.sectionPrice}
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-slate-100">
                      {section.items.map((item, idx) => (
                        <div
                          key={`${section.id}-${idx}`}
                          className="py-2.5 flex items-baseline justify-between gap-4 hover:bg-slate-50/70 -mx-2 px-2 rounded-lg transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm text-slate-900 font-medium leading-snug">
                              <span>{item.name}</span>
                              {item.abv && (
                                <span className="ml-2 text-xs text-slate-400 font-mono tabular-nums">
                                  {item.abv}
                                </span>
                              )}
                            </div>
                            {item.note && (
                              <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                                {item.note}
                              </p>
                            )}
                          </div>

                          {item.price && (
                            <span className="font-mono text-xs sm:text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                              {item.price}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {section.footnotes && section.footnotes.length > 0 && (
                      <div className="pt-1 space-y-0.5 text-xs text-slate-500">
                        {section.footnotes.map((fn, i) => (
                          <p key={i}>{fn}</p>
                        ))}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
