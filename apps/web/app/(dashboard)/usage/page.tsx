import { BarChart3 } from 'lucide-react';

export default function UsagePage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-white">Usage</h1>
      <p className="mt-1 text-sm text-slate-400">Monitor your storage and bandwidth usage</p>

      <div className="mt-8 flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-[#1e293b] p-12 text-center">
        <BarChart3 className="h-12 w-12 text-slate-600" />
        <h2 className="mt-4 text-lg font-medium text-white">Usage analytics coming soon</h2>
        <p className="mt-2 text-sm text-slate-400">
          Track your storage, bandwidth, and API usage over time.
        </p>
      </div>
    </div>
  );
}
