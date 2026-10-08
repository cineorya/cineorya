export function StatCard({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 text-center">
      <span className="text-2xl font-bold text-white">{value}</span>
      <span className="text-xs text-neutral-400">{label}</span>
    </div>
  );
}
