import { n2 } from "@/lib/fitting";

const Card = ({ label, value, testid }: { label: string; value: string; testid: string }) => (
  <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3">
    <p className="text-xs font-semibold uppercase tracking-wider text-[#1E88E5]">{label}</p>
    <p data-testid={testid} className="mt-1 font-mono text-2xl font-bold text-[#1E3A8A]">
      {value}
    </p>
  </div>
);

export default function ResultsCards({ pieceGrams, qty, rate }: { pieceGrams: number; qty: number; rate: number }) {
  const grams = pieceGrams * qty;
  const kg = grams / 1000;
  return (
    <div className="space-y-3" data-testid="results-section">
      <div className="grid grid-cols-2 gap-3">
        <Card label="Kilogram" value={kg.toFixed(3)} testid="weight-kg-val" />
        <Card label="Gram" value={grams.toFixed(2)} testid="weight-g-val" />
        <Card label="Pound" value={(grams / 453.59237).toFixed(3)} testid="weight-lbs-val" />
        <Card label="Ounce" value={(grams / 28.349523).toFixed(2)} testid="weight-oz-val" />
      </div>
      <div className="flex items-center justify-between rounded-2xl bg-[#0F172A] px-5 py-4 text-white">
        <div>
          <p className="text-sm font-semibold">Total Cost</p>
          <p className="text-xs text-slate-400" data-testid="cost-breakdown">
            {qty} pc × {n2(pieceGrams)} g @ ₹{n2(rate)}/kg
          </p>
        </div>
        <p data-testid="total-cost-val" className="font-mono text-2xl font-bold text-[#38BDF8]">
          ₹{(kg * rate).toFixed(2)}
        </p>
      </div>
    </div>
  );
}
