import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  className?: string;
}

export default function BarcodeSvg({
  value,
  height = 36,
  width = 1.4,
  displayValue = true,
  className = '',
}: BarcodeSvgProps) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, value, {
        format: 'CODE128',
        width,
        height,
        displayValue,
        fontSize: 11,
        font: 'JetBrains Mono, monospace',
        margin: 2,
        background: '#ffffff',
        lineColor: '#0F172A',
      });
    } catch {
      // Fallback handled silently for unsupported chars
    }
  }, [value, height, width, displayValue]);

  return <svg ref={ref} className={className} aria-label={`Barcode ${value}`} />;
}
