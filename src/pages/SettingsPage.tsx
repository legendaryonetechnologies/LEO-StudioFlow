import { useRef, useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Moon,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { PERMISSIONS_MATRIX, ROLE_META, hasPermission } from '@/lib/constants';
import { exportJsonBackup, validateBackupJson } from '@/lib/exports';
import type { UserRole } from '@/types/studio';
import { formatDateTime } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

export function SettingsPage() {
  const { toast } = useToast();
  const state = useStudioStore();
  const {
    settings,
    branches,
    staff,
    theme,
    setTheme,
    activeRole,
    activity,
    updateSettings,
    restoreBackup,
    resetDemoData,
  } = state;

  const canEdit = hasPermission(activeRole, 'settings', 'edit');

  const [tab, setTab] = useState<'profile' | 'roles' | 'data' | 'activity'>('profile');
  const [profileForm, setProfileForm] = useState(settings);
  const [resetOpen, setResetOpen] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(profileForm);
    toast('Settings saved', 'Studio profile and preferences updated across app & printouts.');
  };

  const handleBackup = () => {
    exportJsonBackup(state);
    toast('Backup downloaded', 'JSON backup saved to your computer.');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = validateBackupJson(String(reader.result ?? ''));
      if (!result.ok) {
        toast('Invalid backup file', result.error, 'error');
        return;
      }
      restoreBackup(result.data);
      setProfileForm(result.data.settings);
      toast('Backup restored', 'All studio records loaded from JSON backup.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <PageHeader
        title="Settings & Data Management"
        description="Configure studio profile, reference formats, demo role permissions, appearance, backups, and activity history."
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'profile', label: 'Studio Profile & Policies' },
          { value: 'roles', label: 'Users & Permissions' },
          { value: 'data', label: 'Backup & Reset' },
          { value: 'activity', label: 'Activity History', count: activity.length },
        ]}
      />

      {tab === 'profile' && (
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <Card className="p-5">
            <h3 className="mb-3 font-display text-base font-semibold">Business Profile (Used on Printouts)</h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label="Studio Name">
                <Input disabled={!canEdit} value={profileForm.businessName} onChange={(e) => setProfileForm({ ...profileForm, businessName: e.target.value })} />
              </Field>
              <Field label="GSTIN (Demo Label)">
                <Input disabled={!canEdit} value={profileForm.gstinDemo} onChange={(e) => setProfileForm({ ...profileForm, gstinDemo: e.target.value })} />
              </Field>
              <Field label="Phone">
                <Input disabled={!canEdit} value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
              </Field>
              <Field label="Email">
                <Input disabled={!canEdit} value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} />
              </Field>
              <Field label="Address" className="sm:col-span-2">
                <Input disabled={!canEdit} value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
              </Field>
              <Field label="Operating Hours">
                <Input disabled={!canEdit} value={profileForm.operatingHours} onChange={(e) => setProfileForm({ ...profileForm, operatingHours: e.target.value })} />
              </Field>
              <Field label="Date Display Format">
                <Select disabled={!canEdit} value={profileForm.dateFormat} onChange={(e) => setProfileForm({ ...profileForm, dateFormat: e.target.value as typeof profileForm.dateFormat })}>
                  <option value="DD MMM YYYY">DD MMM YYYY (25 Dec 2026)</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY (25/12/2026)</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-25)</option>
                </Select>
              </Field>
              <Field label="Default Demo Tax % (GST)">
                <Input disabled={!canEdit} type="number" min={0} max={50} value={profileForm.defaultTaxPercent} onChange={(e) => setProfileForm({ ...profileForm, defaultTaxPercent: Number(e.target.value) })} />
              </Field>
              <Field label="Appearance Theme">
                <div className="flex gap-2">
                  <Button type="button" variant={theme === 'light' ? 'brass' : 'outline'} size="sm" onClick={() => setTheme('light')}>
                    <Sun className="h-3.5 w-3.5" /> Warm White
                  </Button>
                  <Button type="button" variant={theme === 'dark' ? 'brass' : 'outline'} size="sm" onClick={() => setTheme('dark')}>
                    <Moon className="h-3.5 w-3.5" /> Obsidian Dark
                  </Button>
                </div>
              </Field>
              <Field label="Default Quote Terms" className="sm:col-span-2">
                <Textarea disabled={!canEdit} value={profileForm.defaultTerms} onChange={(e) => setProfileForm({ ...profileForm, defaultTerms: e.target.value })} />
              </Field>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 font-display text-base font-semibold">Reference Number Prefixes</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {(Object.keys(profileForm.refFormats) as (keyof typeof profileForm.refFormats)[]).map((k) => {
                const rawLabel = k.replace('Prefix', '');
                const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
                return (
                  <Field key={k} label={label}>
                    <Input
                      disabled={!canEdit}
                      value={profileForm.refFormats[k]}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          refFormats: { ...profileForm.refFormats, [k]: e.target.value.toUpperCase() },
                        })
                      }
                      className="font-mono text-xs"
                    />
                  </Field>
                );
              })}
            </div>
          </Card>

          {canEdit && (
            <div className="flex justify-end">
              <Button type="submit" variant="brass">
                <Save className="h-4 w-4" /> Save Studio Settings
              </Button>
            </div>
          )}
        </form>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-[var(--accent-brass)]/35 bg-[var(--accent-brass-soft)] p-3.5 text-xs text-[var(--accent-brass-ink)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Frontend Demo Access Control:</strong> Role permissions below dynamically control visibility and buttons inside this browser demo. They are <strong>not</strong> production-grade security or backend authorization.
            </p>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Clients</th>
                    <th className="px-4 py-3">Bookings</th>
                    <th className="px-4 py-3">Projects</th>
                    <th className="px-4 py-3">Gallery</th>
                    <th className="px-4 py-3">Albums</th>
                    <th className="px-4 py-3">Delivery</th>
                    <th className="px-4 py-3">Reports</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {(Object.keys(ROLE_META) as UserRole[]).map((role) => (
                    <tr key={role} className={role === activeRole ? 'bg-[var(--accent-brass-soft)]/40' : ''}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[var(--text-primary)]">{ROLE_META[role].label}</p>
                        {role === activeRole && <Badge tone="brass">Active</Badge>}
                      </td>
                      {(['clients', 'bookings', 'projects', 'gallery', 'albums', 'delivery', 'reports'] as const).map((mod) => (
                        <td key={mod} className="px-4 py-3 text-[11px] text-[var(--text-secondary)]">
                          {PERMISSIONS_MATRIX[role][mod].length > 0
                            ? PERMISSIONS_MATRIX[role][mod].join(', ')
                            : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 font-display text-sm font-semibold">Branches & Crew Directory</h3>
            <p className="mb-3 text-xs text-[var(--text-muted)]">
              {branches.length} branches configured &middot; {staff.length} active staff members
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {staff.map((m) => (
                <div key={m.id} className="rounded-md border border-[var(--border-default)] p-3 text-xs">
                  <p className="font-semibold text-[var(--text-primary)]">{m.name}</p>
                  <p className="text-[var(--text-secondary)]">{m.title}</p>
                  <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)]">{m.phone} &middot; {m.code}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="space-y-3 p-5">
            <h3 className="font-display text-base font-semibold">JSON Backup & Restore</h3>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Export your complete browser database (clients, bookings, projects, local gallery metadata, albums, invoices, settings, and activity log) as a portable JSON file.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="brass" size="sm" onClick={handleBackup}>
                <Download className="h-3.5 w-3.5" /> Download JSON Backup
              </Button>
              <input ref={restoreInputRef} type="file" accept="application/json,.json" className="hidden" onChange={handleRestoreFile} />
              <Button variant="outline" size="sm" onClick={() => restoreInputRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Restore from JSON
              </Button>
            </div>
          </Card>

          <Card className="space-y-3 border-red-600/25 p-5">
            <h3 className="font-display text-base font-semibold text-red-700 dark:text-red-400">Reset Demo Data</h3>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Restore the initial Tamil Nadu fictional photography studio seed dataset. Any custom records you added in this browser will be replaced.
            </p>
            <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset to Initial Seed
            </Button>
          </Card>
        </div>
      )}

      {tab === 'activity' && (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-[var(--border-default)]">
            {activity.map((a) => (
              <li key={a.id} className="flex flex-col gap-1 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brass">{a.module}</Badge>
                    <span className="font-semibold text-[var(--text-primary)]">{a.action}</span>
                    {a.entityRefId && (
                      <span className="font-mono text-[10px] text-[var(--accent-brass-ink)]">{a.entityRefId}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{a.detail}</p>
                </div>
                <div className="shrink-0 text-[11px] text-[var(--text-muted)] sm:text-right">
                  <p>{a.actorName}</p>
                  <p>{formatDateTime(a.timestamp, settings.dateFormat)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          toast('Demo data restored', 'Initial interconnected studio dataset loaded.');
        }}
        title="Reset All Studio Demo Data?"
        description="This replaces your current browser storage with the original fictional LEO StudioFlow seed data. Download a JSON backup first if you want to keep your edits."
        confirmLabel="Reset Demo Data"
        danger
      />
    </div>
  );
}
