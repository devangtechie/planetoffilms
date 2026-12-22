import React, { useState, useEffect } from "react";
import { BarChart3, Building2, Plus, Trash, Save, ArrowUp, ArrowDown } from "lucide-react";
import {
  BoxOfficeLeaderboardItem,
  BoxOfficeRegion,
  HomePageConfig,
  StudioMarketShareItem,
} from "../../types";
import { BOX_OFFICE_REGIONS, DEFAULT_HOME_CONFIG, mergeHomeConfig } from "../../lib/homeConfigDefaults";
import { saveHomeConfig } from "../../lib/api";

interface WpBoxOfficeManagerProps {
  homeConfig: HomePageConfig;
  onSaved: (next: HomePageConfig) => void;
}

export default function WpBoxOfficeManager({ homeConfig, onSaved }: WpBoxOfficeManagerProps) {
  const [draft, setDraft] = useState<HomePageConfig>(() => mergeHomeConfig(homeConfig));
  const [activeRegion, setActiveRegion] = useState<BoxOfficeRegion>("usa");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setDraft(mergeHomeConfig(homeConfig));
  }, [homeConfig]);

  const rows: BoxOfficeLeaderboardItem[] =
    draft.boxOffice.regionalLeaderboards?.[activeRegion] ||
    (activeRegion === "usa"
      ? draft.boxOffice.leaderboard
      : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards?.[activeRegion]) ||
    [];

  const studios: StudioMarketShareItem[] =
    draft.boxOffice.studioMarketShare && draft.boxOffice.studioMarketShare.length > 0
      ? draft.boxOffice.studioMarketShare
      : DEFAULT_HOME_CONFIG.boxOffice.studioMarketShare || [];

  const updateRegionRows = (nextRows: BoxOfficeLeaderboardItem[]) => {
    const ranked = nextRows.map((r, i) => ({ ...r, rank: i + 1 }));
    setDraft((prev) => ({
      ...prev,
      boxOffice: {
        ...prev.boxOffice,
        ...(activeRegion === "usa" ? { leaderboard: ranked } : {}),
        regionalLeaderboards: {
          ...(prev.boxOffice.regionalLeaderboards || {}),
          [activeRegion]: ranked,
        },
      },
    }));
  };

  const handleRowField = (idx: number, patch: Partial<BoxOfficeLeaderboardItem>) => {
    const next = rows.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    updateRegionRows(next);
  };

  const moveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    updateRegionRows(next);
  };

  const addRow = () => {
    updateRegionRows([
      ...rows,
      {
        rank: rows.length + 1,
        title: "New Release",
        distributor: "Studio",
        weekend: "$0.0M",
        domestic: "$0.0M",
        worldwide: "$0.0M",
        change: "NEW",
        isPositive: true,
      },
    ]);
  };

  const deleteRow = (idx: number) => {
    updateRegionRows(rows.filter((_, i) => i !== idx));
  };

  const updateStudios = (next: StudioMarketShareItem[]) => {
    setDraft((prev) => ({
      ...prev,
      boxOffice: {
        ...prev.boxOffice,
        studioMarketShare: next,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await saveHomeConfig(draft);
      const merged = mergeHomeConfig(saved || draft);
      setDraft(merged);
      onSaved(merged);
      setNotice("Box Office Tracker & Studio Market Share saved live!");
    } catch (err: any) {
      setError(err?.message || "Failed to save Box Office & Studio Market Share.");
    } finally {
      setSaving(false);
    }
  };

  const regionMeta = BOX_OFFICE_REGIONS.find((r) => r.key === activeRegion);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C3C4C7] pb-4">
        <div>
          <h2 className="text-2xl font-normal text-[#1D2327] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#2271B1]" /> Box Office Tracker &amp; Studio Market Share
          </h2>
          <p className="text-xs text-[#646970]">
            Manage weekend box office rankings across USA, India, China, Korea &amp; UK plus the live Studio Market Share chart on Box Office &amp; Trade.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="flex items-center gap-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save All Changes"}
        </button>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs">
          {error}
        </div>
      )}

      {/* ─── SECTION 1: BOX OFFICE TRACKER (5 REGIONS) ─── */}
      <div className="bg-white border border-[#C3C4C7] p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCDCDE] pb-3">
          <div className="flex items-center gap-2 font-semibold text-sm text-[#1D2327]">
            <BarChart3 className="w-4 h-4 text-[#2271B1]" /> Regional Box Office Leaderboard
          </div>
          <div className="flex flex-wrap gap-1.5">
            {BOX_OFFICE_REGIONS.map((reg) => (
              <button
                key={reg.key}
                type="button"
                onClick={() => setActiveRegion(reg.key)}
                className={`px-3 py-1 rounded-sm cursor-pointer font-semibold ${
                  activeRegion === reg.key
                    ? "bg-[#2271B1] text-white"
                    : "bg-[#F6F7F7] border border-[#C3C4C7] text-[#50575E] hover:border-[#2271B1]"
                }`}
              >
                {reg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-medium mb-1">Table Kicker</label>
            <input
              type="text"
              value={draft.boxOffice.tableKicker}
              onChange={(e) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, tableKicker: e.target.value } })}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Table Subtitle</label>
            <input
              type="text"
              value={draft.boxOffice.tableSubtitle}
              onChange={(e) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, tableSubtitle: e.target.value } })}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Weekend / Period Badge</label>
            <input
              type="text"
              value={draft.boxOffice.tablePeriodBadge}
              onChange={(e) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, tablePeriodBadge: e.target.value } })}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-[#DCDCDE]">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-[#F6F7F7] border-b border-[#DCDCDE]">
              <tr>
                <th className="p-2 w-12">#</th>
                <th className="p-2">Film Title</th>
                <th className="p-2">Distributor</th>
                <th className="p-2 w-24">Weekend</th>
                <th className="p-2 w-24">{regionMeta?.localColLabel || "Local Gross"}</th>
                <th className="p-2 w-24">Worldwide</th>
                <th className="p-2 w-24">Change</th>
                <th className="p-2 w-20">Trend</th>
                <th className="p-2 text-right w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F1]">
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td className="p-2 font-mono font-bold text-[#1D2327]">{idx + 1}</td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={row.title}
                      onChange={(e) => handleRowField(idx, { title: e.target.value })}
                      className="w-full border border-[#C3C4C7] px-2 py-1 rounded-sm"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={row.distributor}
                      onChange={(e) => handleRowField(idx, { distributor: e.target.value })}
                      className="w-full border border-[#C3C4C7] px-2 py-1 rounded-sm"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={row.weekend}
                      onChange={(e) => handleRowField(idx, { weekend: e.target.value })}
                      className="w-full border border-[#C3C4C7] px-2 py-1 font-mono rounded-sm"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={row.domestic}
                      onChange={(e) => handleRowField(idx, { domestic: e.target.value })}
                      className="w-full border border-[#C3C4C7] px-2 py-1 font-mono rounded-sm"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={row.worldwide}
                      onChange={(e) => handleRowField(idx, { worldwide: e.target.value })}
                      className="w-full border border-[#C3C4C7] px-2 py-1 font-mono rounded-sm"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={row.change}
                      onChange={(e) => handleRowField(idx, { change: e.target.value })}
                      className="w-full border border-[#C3C4C7] px-2 py-1 font-mono rounded-sm"
                    />
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      onClick={() => handleRowField(idx, { isPositive: !row.isPositive })}
                      className={`px-2 py-1 rounded-sm font-bold text-[10px] cursor-pointer ${
                        row.isPositive ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                      }`}
                    >
                      {row.isPositive ? "UP ▲" : "DN ▼"}
                    </button>
                  </td>
                  <td className="p-2 text-right whitespace-nowrap space-x-1">
                    <button type="button" onClick={() => moveRow(idx, -1)} disabled={idx === 0} className="p-1 text-[#50575E] hover:text-[#2271B1] disabled:opacity-30 cursor-pointer" title="Move Up">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => moveRow(idx, 1)} disabled={idx === rows.length - 1} className="p-1 text-[#50575E] hover:text-[#2271B1] disabled:opacity-30 cursor-pointer" title="Move Down">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => deleteRow(idx)} className="p-1 text-red-600 hover:bg-red-50 rounded-sm cursor-pointer" title="Delete Row">
                      <Trash className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          onClick={addRow}
          className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] font-semibold rounded-sm inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Film Row ({regionMeta?.label})
        </button>
      </div>

      {/* ─── SECTION 2: STUDIO MARKET SHARE ─── */}
      <div className="bg-white border border-[#C3C4C7] p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCDCDE] pb-3">
          <div className="flex items-center gap-2 font-semibold text-sm text-[#1D2327]">
            <Building2 className="w-4 h-4 text-[#2271B1]" /> Studio Market Share Chart
          </div>
          <div className="w-full sm:w-72">
            <input
              type="text"
              value={draft.boxOffice.studioMarketShareTitle || ""}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  boxOffice: { ...draft.boxOffice, studioMarketShareTitle: e.target.value },
                })
              }
              placeholder="Studio Market Share (2025–26)"
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm font-semibold"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {studios.map((s, idx) => {
            const pct = Math.min(100, Math.max(0, parseFloat(String(s.share || "0").replace(/[^0-9.]/g, "")) || 0));
            return (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center bg-[#F6F7F7] border border-[#DCDCDE] p-2.5 rounded-sm">
                <div className="md:col-span-4">
                  <label className="text-[10px] text-[#646970] block mb-0.5">Studio Name</label>
                  <input
                    type="text"
                    value={s.studio}
                    onChange={(e) => updateStudios(studios.map((item, i) => (i === idx ? { ...item, studio: e.target.value } : item)))}
                    className="w-full border border-[#C3C4C7] bg-white px-2.5 py-1.5 rounded-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-[10px] text-[#646970] block mb-0.5">Share %</label>
                  <input
                    type="text"
                    value={s.share}
                    onChange={(e) => updateStudios(studios.map((item, i) => (i === idx ? { ...item, share: e.target.value } : item)))}
                    placeholder="24.2%"
                    className="w-full border border-[#C3C4C7] bg-white px-2.5 py-1.5 font-mono rounded-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-[10px] text-[#646970] block mb-0.5">Gross Total</label>
                  <input
                    type="text"
                    value={s.gross}
                    onChange={(e) => updateStudios(studios.map((item, i) => (i === idx ? { ...item, gross: e.target.value } : item)))}
                    placeholder="$1.42B"
                    className="w-full border border-[#C3C4C7] bg-white px-2.5 py-1.5 font-mono rounded-sm"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="text-[10px] text-[#646970] block mb-1">Live Bar Preview</label>
                  <div className="w-full bg-[#1D2327] h-2.5 rounded-sm overflow-hidden">
                    <div className="bg-[#C5A059] h-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="md:col-span-1 text-right pt-3">
                  <button
                    type="button"
                    onClick={() => updateStudios(studios.filter((_, i) => i !== idx))}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-sm cursor-pointer"
                    title="Delete Studio"
                  >
                    <Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => updateStudios([...studios, { studio: "New Studio", share: "5.0%", gross: "$300M" }])}
          className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] font-semibold rounded-sm inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Studio
        </button>
      </div>
    </div>
  );
}
