import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Check, Copy, Download, FileCode } from 'lucide-react';
import { downloadBarcodePNG, downloadBarcodeSVG } from '../lib/exports';

interface BarcodeDisplayProps {
  value: string;
  label?: string;
  filenameBase?: string;
  height?: number;
  width?: number;
  showActions?: boolean;
  compact?: boolean;
}

export function BarcodeDisplay({
  value,
  label,
  filenameBase,
  height = 64,
  width = 2,
  showActions = true,
  compact = false,
}: BarcodeDisplayProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: 'CODE128',
        lineColor: '#0F2342',
        background: '#FFFFFF',
        width,
        height,
        displayValue: true,
        font: 'JetBrains Mono, monospace',
        fontSize: compact ? 11 : 13,
        margin: compact ? 4 : 8,
      });
    } catch (err) {
      console.error('Barcode render failed:', err);
    }
  }, [value, height, width, compact]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const baseName = filenameBase || value;

  return (
    <div className="flex flex-col items-center w-full">
      <div className="w-full flex items-center justify-center bg-white border border-slate-200 rounded-lg p-3 overflow-x-auto">
        <svg ref={svgRef} className="max-w-full h-auto" aria-label={`Barcode ${value}`} />
      </div>

      {label && (
        <p className="mt-2 text-xs text-slate-500 text-center">{label}</p>
      )}

      {showActions && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 no-print">
          <button
            type="button"
            onClick={() => downloadBarcodePNG(value, baseName)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            PNG
          </button>
          <button
            type="button"
            onClick={() => downloadBarcodeSVG(value, baseName)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCode className="w-3.5 h-3.5" />
            SVG
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Code'}
          </button>
        </div>
      )}
    </div>
  );
}
