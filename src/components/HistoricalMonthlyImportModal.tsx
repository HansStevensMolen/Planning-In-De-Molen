import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import {
  CustomHistoricalMonthDataset,
  deleteCustomHistoricalMonth,
  getStoredCustomHistoricalMonths,
  parseHistoricalMonthlyFile,
  saveCustomHistoricalMonths
} from '../utils/customHistoricalForecast';
import { BUILT_IN_HISTORICAL_MONTHS_SUMMARY } from '../utils/december2026Forecast';

interface HistoricalMonthlyImportModalProps {
  onClose: () => void;
  onDataUpdated: () => void;
}

export default function HistoricalMonthlyImportModal({
  onClose,
  onDataUpdated
}: HistoricalMonthlyImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [storedMonths, setStoredMonths] = useState<CustomHistoricalMonthDataset[]>(() =>
    getStoredCustomHistoricalMonths()
  );
  const [previewDatasets, setPreviewDatasets] = useState<CustomHistoricalMonthDataset[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsParsing(true);
    try {
      const parsed = await parseHistoricalMonthlyFile(file);
      setPreviewDatasets(parsed);
    } catch (err: unknown) {
      setPreviewDatasets(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Het bestand kon niet worden ingelezen. Controleer of het een geldig CSV- of Excel-bestand is.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleConfirmSave = () => {
    if (!previewDatasets || previewDatasets.length === 0) return;
    const updated = saveCustomHistoricalMonths(previewDatasets);
    setStoredMonths(updated);
    const labels = previewDatasets.map(d => d.label).join(', ');
    setSuccessMsg(`Opgeslagen: ${labels}. De vergelijkbare dagen en norm-richturen voor het volgende jaar zijn direct actief.`);
    setPreviewDatasets(null);
    onDataUpdated();
  };

  const handleDeleteMonth = (id: string) => {
    const updated = deleteCustomHistoricalMonth(id);
    setStoredMonths(updated);
    onDataUpdated();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl max-h-[88vh] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-slate-900 tracking-tight truncate">
                Maandcijfers importeren (CSV / Excel)
              </h3>
              <p className="text-xs text-slate-500">
                Upload je maandelijkse export (&ldquo;Horeca Inkomsten per Gewerkt Uur&rdquo;) om direct richturen voor het volgende jaar te berekenen.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer shrink-0"
            aria-label="Sluiten"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Upload Dropzone */}
          <div
            onDragOver={e => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={e => {
              e.preventDefault();
              setIsDragging(false);
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition cursor-pointer ${
              isDragging
                ? 'border-orange-500 bg-orange-50/70'
                : 'border-slate-300 bg-slate-50/60 hover:border-orange-400 hover:bg-orange-50/30'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={e => {
                handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="w-10 h-10 mx-auto rounded-xl bg-white border border-slate-200 text-orange-600 flex items-center justify-center mb-2.5">
              <Upload size={18} />
            </div>
            <p className="text-sm font-bold text-slate-800">
              {isParsing ? 'Bestand wordt ingelezen...' : 'Sleep een CSV- of Excel-bestand hierheen, of klik om te kiezen'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Ondersteunt .xlsx, .xls en .csv • Automatische herkenning van Datum, Omzet, Uren Keuken &amp; Uren Zaal.
            </p>
            <p className="text-[11px] text-slate-500 mt-2">
              Normen: €86/u totaal • €124/u keuken (€140 op zondag) • €162/u zaal
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
              <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Preview parsed file */}
          {previewDatasets && previewDatasets.length > 0 && (
            <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-tight text-slate-900">
                    Voorbeeld van ingelezen gegevens
                  </h4>
                  <p className="text-xs text-slate-600">
                    Controleer de totalen en klik op opslaan om de richturen te activeren.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewDatasets(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Annuleren
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSave}
                    className="px-3.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-black transition cursor-pointer"
                  >
                    Opslaan &amp; Activeren
                  </button>
                </div>
              </div>

              {previewDatasets.map(ds => (
                <div key={ds.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-black text-slate-900 capitalize">
                      {ds.label} ({ds.days.length} dagen) → voorspelt {ds.month}/{ds.year + 1}
                    </span>
                    <div className="flex items-center gap-3 tabular-nums text-[11px] font-bold text-slate-700">
                      <span>Keuken: {ds.totalKeukenHours}u</span>
                      <span>Zaal: {ds.totalZaalHours}u</span>
                      <span>Totaal: {ds.totalHours}u</span>
                      {ds.totalRevenue > 0 && (
                        <span className="text-emerald-700">
                          Omzet: €{ds.totalRevenue.toLocaleString('nl-BE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="max-h-44 overflow-y-auto">
                    <table className="w-full text-left text-[11px] tabular-nums">
                      <thead className="bg-white sticky top-0 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-1.5 px-3 font-bold">Datum</th>
                          <th className="py-1.5 px-3 text-right font-bold">Keuken</th>
                          <th className="py-1.5 px-3 text-right font-bold">Zaal</th>
                          <th className="py-1.5 px-3 text-right font-bold">Totaal</th>
                          <th className="py-1.5 px-3 text-right font-bold">Omzet/u</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ds.days.slice(0, 12).map(d => (
                          <tr key={d.isoDate}>
                            <td className="py-1.5 px-3 font-medium text-slate-800">{d.isoDate}</td>
                            <td className="py-1.5 px-3 text-right text-slate-700">{d.keukenHours}u</td>
                            <td className="py-1.5 px-3 text-right text-slate-700">{d.zaalHours}u</td>
                            <td className="py-1.5 px-3 text-right font-bold text-slate-900">{d.totalHours}u</td>
                            <td className="py-1.5 px-3 text-right text-slate-700">
                              {d.revenuePerHourTotal > 0 ? `€${d.revenuePerHourTotal.toFixed(2)}` : '–'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {ds.days.length > 12 && (
                      <div className="px-3 py-1.5 text-[11px] text-slate-500 bg-slate-50 border-t border-slate-100">
                        + nog {ds.days.length - 12} dagen in dit bestand
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Active datasets list */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-black uppercase tracking-tight text-slate-700">
              Actieve referentiedata
            </h4>

            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
              {BUILT_IN_HISTORICAL_MONTHS_SUMMARY.map(item => (
                <div key={item.month} className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-slate-50/70">
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900">{item.label}</span>
                    <span className="text-slate-500 ml-2">{item.targetDescription}</span>
                  </div>
                  <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
                    {item.days2025 + item.days2026} dagen
                  </span>
                </div>
              ))}
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-slate-50/70">
                <div>
                  <span className="font-bold text-slate-900">December 2025</span>
                  <span className="text-slate-500 ml-2">Standaard ingebouwd (ongewijzigd) → december 2026</span>
                </div>
                <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">31 dagen</span>
              </div>

              {storedMonths.map(ds => (
                <div key={ds.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 capitalize truncate">
                      {ds.label}
                      <span className="ml-2 text-[11px] font-semibold text-emerald-700">
                        → voorspelt {ds.month}/{ds.year + 1}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {ds.days.length} dagen • Keuken {ds.totalKeukenHours}u • Zaal {ds.totalZaalHours}u • Totaal {ds.totalHours}u
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMonth(ds.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                    title="Verwijder geïmporteerde maand"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
