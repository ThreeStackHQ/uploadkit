import { Settings } from 'lucide-react';

export default function SettingsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-white">Settings</h1>
      <p className="mt-1 text-sm text-slate-400">Manage your workspace settings</p>

      <div className="mt-8 flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-[#1e293b] p-12 text-center">
        <Settings className="h-12 w-12 text-slate-600" />
        <h2 className="mt-4 text-lg font-medium text-white">Settings coming soon</h2>
        <p className="mt-2 text-sm text-slate-400">
          Configure your workspace, billing, and preferences.
        </p>
      </div>
    </div>
  );
}
