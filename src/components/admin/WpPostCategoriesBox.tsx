import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FolderTree,
  Home,
  Search,
  Star,
  X,
  Check,
} from "lucide-react";
import { ArticleCategory, Category, SectionKey } from "../../types";
import {
  ALL_WP_CATEGORY_OPTIONS,
  buildHierarchicalCategories,
  WpCategoryOption,
} from "../../lib/wpCategories";

interface WpPostCategoriesBoxProps {
  categories: Category[];
  wpCategories: string[];
  subcategory: string;
  sections: SectionKey[];
  onToggleCategory: (
    catName: string,
    routeCat: ArticleCategory,
    secKey: SectionKey,
    parentName?: string
  ) => void;
  onToggleHomeSection: () => void;
  onSetPrimary: (name: string, opt?: WpCategoryOption) => void;
  onClearAll: () => void;
}

export default function WpPostCategoriesBox({
  categories,
  wpCategories,
  subcategory,
  sections,
  onToggleCategory,
  onToggleHomeSection,
  onSetPrimary,
  onClearAll,
}: WpPostCategoriesBoxProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const { groups, extras } = useMemo(
    () => buildHierarchicalCategories(categories),
    [categories]
  );

  // Split parent groups into those with children vs standalone root items (top5agathachristie, Uncategorized)
  const parentGroups = useMemo(
    () => groups.filter((g) => g.children.length > 0),
    [groups]
  );
  const standaloneItems = useMemo<WpCategoryOption[]>(() => {
    const roots = groups
      .filter((g) => g.children.length === 0)
      .map((g) => ({
        name: g.parent,
        slug: g.parent
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, ""),
        routeCategory: g.routeCategory,
        sectionKey: g.sectionKey,
      }));
    return [...roots, ...extras];
  }, [groups, extras]);

  // Default: expand groups that already have a selected item (or POF News if none)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    () => {
      const initial: Record<string, boolean> = {};
      let anySelected = false;
      for (const grp of parentGroups) {
        const hasSel =
          wpCategories.includes(grp.parent) ||
          grp.children.some((c) => wpCategories.includes(c.name));
        if (hasSel) anySelected = true;
        initial[grp.parent] = hasSel;
      }
      if (!anySelected && parentGroups.length > 0) {
        initial["POF News"] = true;
        initial["POF Features"] = true;
      }
      return initial;
    }
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const filteredGroups = useMemo(() => {
    if (!isSearching) return parentGroups;
    return parentGroups
      .map((grp) => {
        const parentMatch = grp.parent.toLowerCase().includes(normalizedQuery);
        const matchingChildren = grp.children.filter((ch) =>
          ch.name.toLowerCase().includes(normalizedQuery)
        );
        if (parentMatch) return grp;
        if (matchingChildren.length > 0) {
          return { ...grp, children: matchingChildren };
        }
        return null;
      })
      .filter(Boolean) as typeof parentGroups;
  }, [parentGroups, normalizedQuery, isSearching]);

  const filteredStandalone = useMemo(() => {
    if (!isSearching) return standaloneItems;
    return standaloneItems.filter((item) =>
      item.name.toLowerCase().includes(normalizedQuery)
    );
  }, [standaloneItems, normalizedQuery, isSearching]);

  const toggleGroupExpand = (parent: string) => {
    setExpandedGroups((prev) => ({ ...prev, [parent]: !prev[parent] }));
  };

  const allExpanded = parentGroups.every((g) => expandedGroups[g.parent]);
  const toggleExpandAll = () => {
    const nextState = !allExpanded;
    const next: Record<string, boolean> = {};
    for (const g of parentGroups) next[g.parent] = nextState;
    setExpandedGroups(next);
  };

  const resolveOption = (name: string): WpCategoryOption | undefined => {
    return (
      ALL_WP_CATEGORY_OPTIONS.find((o) => o.name === name) ||
      standaloneItems.find((o) => o.name === name)
    );
  };

  const showOnHome = sections.includes("home");

  return (
    <div className="bg-white border border-[#C3C4C7] rounded-sm shadow-xs overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-[#DCDCDE] bg-[#F6F7F7] flex items-center justify-between gap-2">
        <span className="font-semibold text-xs text-[#1D2327] flex items-center gap-1.5">
          <FolderTree className="w-3.5 h-3.5 text-[#2271B1]" />
          Categories
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
              wpCategories.length > 0
                ? "bg-[#2271B1] text-white"
                : "bg-[#E0E0E0] text-[#50575E]"
            }`}
          >
            {wpCategories.length} selected
          </span>
        </div>
      </div>

      <div className="p-3.5 space-y-3">
        {/* Selected Pills Summary */}
        {wpCategories.length > 0 && (
          <div className="bg-[#F6F9FC] border border-[#C5D9ED] rounded-sm p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#2271B1]">
                Selected Categories
              </span>
              <button
                type="button"
                onClick={onClearAll}
                className="text-[10px] text-[#646970] hover:text-red-600 font-medium cursor-pointer"
              >
                Clear all
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {wpCategories.map((catName) => {
                const isPrimary = catName === subcategory;
                const opt = resolveOption(catName);
                return (
                  <span
                    key={catName}
                    className={`inline-flex items-center gap-1 text-[11px] font-medium pl-2 pr-1 py-0.5 rounded-full border transition-colors ${
                      isPrimary
                        ? "bg-[#2271B1] text-white border-[#135E96]"
                        : "bg-white text-[#1D2327] border-[#B6C7D8] hover:border-[#2271B1]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSetPrimary(catName, opt)}
                      title={
                        isPrimary
                          ? "Primary category badge"
                          : "Click to set as Primary category"
                      }
                      className="inline-flex items-center gap-1 cursor-pointer"
                    >
                      {isPrimary ? (
                        <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                      ) : (
                        <Star className="w-2.5 h-2.5 text-[#8C8F94] hover:text-amber-500" />
                      )}
                      <span>{catName}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleCategory(
                          catName,
                          opt?.routeCategory || "news",
                          opt?.sectionKey || "home",
                          opt?.parentName
                        )
                      }
                      aria-label={`Remove ${catName}`}
                      className={`p-0.5 rounded-full cursor-pointer ${
                        isPrimary
                          ? "hover:bg-white/20 text-white"
                          : "hover:bg-red-50 text-[#646970] hover:text-red-600"
                      }`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                );
              })}
            </div>
            <p className="text-[10px] text-[#646970]">
              Click any star (<Star className="w-2.5 h-2.5 inline -mt-0.5 text-amber-500" />) to pick the primary badge shown on cards.
            </p>
          </div>
        )}

        {/* Home Page Featured Placement Toggle Card */}
        <button
          type="button"
          onClick={onToggleHomeSection}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-sm border text-left transition-colors cursor-pointer ${
            showOnHome
              ? "bg-[#F0F6FC] border-[#2271B1] text-[#135E96]"
              : "bg-[#FAFAFA] border-[#DCDCDE] text-[#50575E] hover:border-[#8C8F94]"
          }`}
        >
          <span className="flex items-center gap-2 text-xs font-semibold">
            <Home className={`w-3.5 h-3.5 ${showOnHome ? "text-[#2271B1]" : "text-[#8C8F94]"}`} />
            Show on Home Page
          </span>
          <span
            className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
              showOnHome ? "bg-[#2271B1]" : "bg-[#C3C4C7]"
            }`}
          >
            <span
              className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                showOnHome ? "translate-x-3.5" : "translate-x-0.5"
              }`}
            />
          </span>
        </button>

        {/* Search Input + Expand/Collapse */}
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8C8F94] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search categories..."
              className="w-full border border-[#8C8F94] focus:border-[#2271B1] focus:outline-none pl-8 pr-7 py-1.5 text-xs text-[#1D2327] rounded-sm bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear category search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8C8F94] hover:text-[#1D2327] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!isSearching && (
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] text-[#646970]">
                Pick one or more sections
              </span>
              <button
                type="button"
                onClick={toggleExpandAll}
                className="text-[10px] font-medium text-[#2271B1] hover:underline cursor-pointer"
              >
                {allExpanded ? "Collapse all" : "Expand all"}
              </button>
            </div>
          )}
        </div>

        {/* Grouped Accordion Category Picker */}
        <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
          {filteredGroups.map((grp) => {
            const isExpanded = isSearching || Boolean(expandedGroups[grp.parent]);
            const parentChecked = wpCategories.includes(grp.parent);
            const selectedChildCount = grp.children.filter((c) =>
              wpCategories.includes(c.name)
            ).length;
            const totalSelectedInGroup =
              selectedChildCount + (parentChecked ? 1 : 0);

            return (
              <div
                key={grp.parent}
                className={`border rounded-sm overflow-hidden transition-colors ${
                  totalSelectedInGroup > 0
                    ? "border-[#8EB5DA]"
                    : "border-[#DCDCDE]"
                }`}
              >
                {/* Group Header */}
                <div
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 transition-colors ${
                    totalSelectedInGroup > 0
                      ? "bg-[#F0F6FC]"
                      : "bg-[#F6F7F7] hover:bg-[#F0F0F1]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleGroupExpand(grp.parent)}
                      className="p-0.5 text-[#646970] hover:text-[#1D2327] cursor-pointer shrink-0"
                      aria-label={`${isExpanded ? "Collapse" : "Expand"} ${grp.parent}`}
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1D2327] cursor-pointer truncate flex-1">
                      <input
                        type="checkbox"
                        checked={parentChecked}
                        onChange={() =>
                          onToggleCategory(
                            grp.parent,
                            grp.routeCategory,
                            grp.sectionKey
                          )
                        }
                        className="accent-[#2271B1] shrink-0"
                      />
                      <span
                        className="truncate"
                        onClick={(e) => {
                          e.preventDefault();
                          toggleGroupExpand(grp.parent);
                        }}
                      >
                        {grp.parent}
                      </span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleGroupExpand(grp.parent)}
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 cursor-pointer ${
                      selectedChildCount > 0 || parentChecked
                        ? "bg-[#2271B1] text-white"
                        : "bg-white text-[#646970] border border-[#DCDCDE]"
                    }`}
                  >
                    {selectedChildCount}/{grp.children.length}
                  </button>
                </div>

                {/* Child Categories Grid */}
                {isExpanded && (
                  <div className="p-2 bg-white border-t border-[#E5E7EB] grid grid-cols-1 gap-1">
                    {grp.children.map((ch) => {
                      const checked = wpCategories.includes(ch.name);
                      const isPrimary = ch.name === subcategory;
                      return (
                        <button
                          key={ch.name}
                          type="button"
                          onClick={() =>
                            onToggleCategory(
                              ch.name,
                              ch.routeCategory || grp.routeCategory,
                              ch.sectionKey || grp.sectionKey,
                              grp.parent
                            )
                          }
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm border text-left text-xs transition-all cursor-pointer ${
                            checked
                              ? "bg-[#F0F6FC] border-[#2271B1] text-[#135E96] font-semibold"
                              : "bg-white border-[#E5E7EB] text-[#1D2327] hover:bg-[#F6F7F7] hover:border-[#C3C4C7]"
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-3.5 h-3.5 rounded-[3px] flex items-center justify-center border shrink-0 transition-colors ${
                                checked
                                  ? "bg-[#2271B1] border-[#2271B1] text-white"
                                  : "bg-white border-[#8C8F94]"
                              }`}
                            >
                              {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                            <span className="truncate">{ch.name}</span>
                          </span>
                          {isPrimary && (
                            <span className="text-[9px] uppercase tracking-wider font-bold bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 rounded-sm shrink-0">
                              Primary
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Other / Standalone / Custom Categories */}
          {filteredStandalone.length > 0 && (
            <div className="border border-[#DCDCDE] rounded-sm overflow-hidden">
              <div className="px-2.5 py-1.5 bg-[#F6F7F7] border-b border-[#E5E7EB] text-[10px] font-semibold uppercase tracking-wider text-[#646970]">
                Other Categories
              </div>
              <div className="p-2 bg-white flex flex-wrap gap-1.5">
                {filteredStandalone.map((item) => {
                  const checked = wpCategories.includes(item.name);
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() =>
                        onToggleCategory(
                          item.name,
                          item.routeCategory,
                          item.sectionKey
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors cursor-pointer ${
                        checked
                          ? "bg-[#2271B1] text-white border-[#135E96]"
                          : "bg-[#FAFAFA] text-[#1D2327] border-[#C3C4C7] hover:border-[#2271B1]"
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                      <span>{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredGroups.length === 0 && filteredStandalone.length === 0 && (
            <div className="text-center py-6 text-xs text-[#646970] bg-[#FAFAFA] border border-dashed border-[#C3C4C7] rounded-sm">
              No category matched &ldquo;{searchQuery}&rdquo;.
            </div>
          )}
        </div>

        {/* Grouped Primary Category Dropdown */}
        <div className="pt-2.5 border-t border-[#E5E7EB]">
          <label className="flex items-center justify-between text-[11px] font-semibold text-[#50575E] mb-1">
            <span className="flex items-center gap-1">
              <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
              Primary Category Badge
            </span>
          </label>
          <select
            value={subcategory}
            onChange={(e) => {
              const val = e.target.value;
              onSetPrimary(val, resolveOption(val));
            }}
            className="w-full border border-[#8C8F94] focus:border-[#2271B1] focus:outline-none px-2.5 py-1.5 text-xs text-[#1D2327] rounded-sm bg-white"
          >
            {wpCategories.length > 0 && (
              <optgroup label="Selected Categories">
                {wpCategories.map((name) => (
                  <option key={`sel-${name}`} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
            )}
            {parentGroups.map((grp) => (
              <optgroup key={grp.parent} label={grp.parent}>
                <option value={grp.parent}>{grp.parent}</option>
                {grp.children.map((ch) => (
                  <option key={ch.slug} value={ch.name}>
                    {ch.name}
                  </option>
                ))}
              </optgroup>
            ))}
            {standaloneItems.length > 0 && (
              <optgroup label="Other Categories">
                {standaloneItems.map((item) => (
                  <option key={item.slug} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            )}
            {!ALL_WP_CATEGORY_OPTIONS.some((o) => o.name === subcategory) &&
              !standaloneItems.some((o) => o.name === subcategory) &&
              subcategory && <option value={subcategory}>{subcategory}</option>}
          </select>
        </div>
      </div>
    </div>
  );
}
