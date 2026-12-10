import { useAccount, deviceOnlyAccount } from '@/lib/account';
import { NativeTools } from '@/lib/native-tools';
import { parseBackup } from '@/lib/backup';
import { isMobileApp } from '@/lib/mobile';
import { supportsReminders, updateReminder, requestDeadlineNotifications } from '@/lib/reminders';

import { localMode } from '@/lib/local-mode';
import React, { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Settings, Moon, Sun, Mail, Download, Upload, Trash2, Info, HelpCircle, Github, Heart, Shield, SlidersHorizontal, Database } from 'lucide-react';
import { AppData } from '@/lib/storage';
import { useToast } from '@/hooks/use-toast';


interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  settings: AppData['settings'];
  onUpdateSettings: (settings: Partial<AppData['settings']>) => void;
  onExportData: () => string;
  onImportData: (data: string) => boolean;
  onClearData: () => void;
}


export const SettingsDialog: React.FC<SettingsDialogProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  onExportData,
  onImportData,
  onClearData,
}) => {
  const account = useAccount();
  const [activeTab, setActiveTab] = useState<'general' | 'privacy' | 'data' | 'about' | 'help'>('general');
  const [importText, setImportText] = useState('');
  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderTime, setReminderTime] = useState(settings.reminderTime || '09:00');
  // No password, lock, or authentication state
  const { toast } = useToast();

  // Handler for importing data
  const handleImport = () => {
    try { parseBackup(importText); } catch {
      toast({title: 'Invalid backup', description: 'Choose a valid OrganizeMe backup. Your data has not changed.', variant: 'destructive'}); return;
    }
    if (!window.confirm('Restore this backup? This replaces your current folders, links, notes, relations, and settings.')) return;
    if (onImportData(importText)) {
      toast({
        title: 'Import successful',
        description: 'Your data has been imported.',
      });
      setImportText('');
    } else {
      toast({
        title: 'Import failed',
        description: 'Invalid data format.',
        variant: 'destructive',
      });
    }
  };

  const readBackupFile = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('File too large');
      const parsed = parseBackup(await file.text());
      setImportText(JSON.stringify(parsed));
      toast({title: 'Backup ready', description: 'Tap Restore backup to replace your current data.'});
    } catch { toast({title: 'Invalid backup file', description: 'Choose an OrganizeMe JSON backup under 10 MB.', variant: 'destructive'}); }
  };
  const chooseBackup = async () => {
    try {
      const result = await NativeTools.openBackup();
      if (result.cancelled || !result.data) return;
      const parsed = parseBackup(result.data);
      setImportText(JSON.stringify(parsed));
      toast({title: 'Backup ready', description: 'Tap Restore backup to replace your current data.'});
    } catch { toast({title: 'Could not open backup', description: 'Choose a valid OrganizeMe JSON backup under 10 MB.', variant: 'destructive'}); }
  };

  // Handler for exporting data
  const handleExport = async () => {
    if (isMobileApp) {
      try { const result = await NativeTools.saveBackup({data: onExportData()}); if (!result.cancelled) toast({title: 'Backup saved'}); }
      catch { toast({ title: 'Backup not saved', description: 'You can try exporting again.' }); }
      return;
    }
    const data = onExportData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'organizeme-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    toast({
      title: 'Export successful',
      description: 'Your data has been exported successfully.',
    });
  };

  // Handler for clearing data
  const handleClear = () => {
    if (!window.confirm("Delete all folders, links, notes and settings in this profile? Export a backup first if you need to keep them.")) return;
    onClearData();
    toast({
      title: 'Data cleared',
      description: 'All app data has been cleared.',
    });
  };

  // Removed global password lock logic

  return (
    <Sheet open={open} onOpenChange={value => { if (!value) onClose(); }}>
      <SheetContent side="right" className="flex h-[100dvh] w-full sm:max-w-2xl flex-col gap-0 p-0">
        <SheetHeader className="border-b px-4 py-4 text-left shrink-0">
          <SheetTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" /> Settings
          </SheetTitle>
        <SheetDescription>Manage your preferences, reminders, and saved data.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <nav className="flex w-16 shrink-0 flex-col items-center gap-3 border-r bg-muted/30 px-1 py-3 overflow-y-auto" aria-label="Settings sections">
            {([
              ['general', 'General', SlidersHorizontal],
              ['privacy', 'Privacy', Shield],
              ['data', 'Data', Database],
              ['about', 'About', Info],
              ['help', 'Help', HelpCircle],
            ] as const).map(([tab, label, Icon]) => <div key={tab} className="flex flex-col items-center gap-1">
              <Button size="icon" className="h-11 w-11 rounded-xl" variant={activeTab === tab ? 'default' : 'ghost'} aria-label={label} title={label} aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}><Icon className="h-5 w-5" aria-hidden="true" /></Button>
              {activeTab === tab && <span className="text-[11px] font-medium text-primary">{label}</span>}
            </div>)}
          </nav>
          <div key={activeTab} className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-5 [&_button]:whitespace-normal [&_button]:min-h-10 [&_input]:min-w-0" role="region" aria-label={`${activeTab} settings`}>
          <h3 className="mb-4 text-lg font-semibold capitalize">{activeTab}</h3>
          {activeTab === 'general' && (
            <div className="space-y-6">
              <Card>
                <CardHeader><CardTitle>Deadline notifications</CardTitle><CardDescription>Get a notification before a link is due. Set its deadline date and time when adding or editing the link. On desktop, Chrome must be running. Mobile reminders use your phone’s notifications.</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  {!supportsReminders && <p className="text-sm text-muted-foreground">Available in the mobile app and Chrome extension.</p>}
                  <div className="flex items-center justify-between"><Label htmlFor="deadline-notifications">Notify before deadlines</Label>
                    <Switch id="deadline-notifications" disabled={!supportsReminders || reminderBusy} checked={!!settings.deadlineReminders} onCheckedChange={async enabled => {
                      setReminderBusy(true);
                      try { if (enabled) await requestDeadlineNotifications(); onUpdateSettings({ deadlineReminders: enabled }); }
                      catch (error) { toast({ title: 'Notifications not enabled', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }); }
                      finally { setReminderBusy(false); }
                    }} />
                  </div>
                  <Label htmlFor="deadline-lead">Remind me</Label>
                  <select id="deadline-lead" className="w-full rounded-md border bg-background p-2" disabled={!supportsReminders} value={settings.deadlineLeadMinutes || 30} onChange={e => onUpdateSettings({ deadlineLeadMinutes: Number(e.target.value) })}>
                    <option value="5">5 minutes before</option><option value="15">15 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option>
                  </select>
                  <p className="text-xs text-muted-foreground">If the reminder time has already passed but the deadline is still ahead, you’ll be notified shortly. Past deadlines do not trigger notifications.</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Daily reminder</CardTitle><CardDescription>A daily nudge to review your saved links. Uses your computer's local time; On desktop, Chrome must be running. Mobile reminders use your phone’s notifications.</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  {!supportsReminders && <p className="text-sm text-muted-foreground">Available in the OrganizeMe Chrome extension.</p>}
                  <div className="flex items-center justify-between"><Label htmlFor="daily-reminder">Enable reminder</Label>
                    <Switch id="daily-reminder" disabled={!supportsReminders || reminderBusy} checked={!!settings.reminderEnabled} onCheckedChange={async enabled => {
                      setReminderBusy(true);
                      try { await updateReminder(enabled, reminderTime); onUpdateSettings({ reminderEnabled: enabled, reminderTime }); toast({ title: enabled ? 'Daily reminder enabled' : 'Reminder turned off' }); }
                      catch (error) { toast({ title: 'Reminder not updated', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }); }
                      finally { setReminderBusy(false); }
                    }} />
                  </div>
                  <Label htmlFor="reminder-time">Reminder time</Label>
                  <Input id="reminder-time" type="time" value={reminderTime} disabled={!supportsReminders || reminderBusy} onChange={e => setReminderTime(e.target.value)} />
                  <Button disabled={!supportsReminders || reminderBusy || !reminderTime} onClick={async () => {
                    setReminderBusy(true);
                    try { await updateReminder(!!settings.reminderEnabled, reminderTime); onUpdateSettings({ reminderTime }); toast({ title: 'Reminder time saved' }); }
                    catch (error) { toast({ title: 'Reminder not updated', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }); }
                    finally { setReminderBusy(false); }
                  }}>Save reminder time</Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sun className="h-4 w-4" />
                    Appearance
                  </CardTitle>
                  <CardDescription>
                    Customize the app's appearance
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="dark-mode">Dark Mode</Label>
                      <p className="text-sm text-muted-foreground">
                        Toggle between light and dark themes
                      </p>
                    </div>
                    <Switch
                      id="dark-mode"
                      checked={settings.darkMode}
                      onCheckedChange={(checked) => onUpdateSettings({ darkMode: checked })}
                    />
                  </div>
                </CardContent>
              </Card>
              {localMode ? <Card><CardHeader><CardTitle>Account storage</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">{account.user ? deviceOnlyAccount ? 'This account stays on this phone. Use backups to transfer your content.' : 'Changes are saved to your account server. Other signed-in devices refresh while the app is open. Keep the app open until unsaved changes have been sent.' : 'Guest content stays on this device. Sign in through Profile to use an account.'}</p></CardContent></Card> : (<Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    Account
                  </CardTitle>
                  <CardDescription>
                    Manage your account settings
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email (Optional)</Label>
                    <Input
                      id="email"
                      type="email"
                      value={settings.email || ''}
                      onChange={(e) => onUpdateSettings({ email: e.target.value || null })}
                      placeholder="your@email.com"
                    />
                    <p className="text-sm text-muted-foreground">
                      For future sync features
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Sync</Label>
                      <p className="text-sm text-muted-foreground">
                        {localMode ? 'Unavailable in local mode. Export a backup from the Data tab.' : 'Sync your data across devices'}
                      </p>
                    </div>
                    <Switch
                      disabled={localMode}
                      checked={!localMode && settings.syncEnabled}
                      onCheckedChange={async (checked) => {
                        onUpdateSettings({ syncEnabled: checked });
                        if (checked) {
                          if (typeof window !== 'undefined' && window.syncAppData) {
                            await window.syncAppData();
                          }
                        }
                      }}
                    />
                  </div>
                </CardContent>
              </Card>)}

            </div>
          )}
          {activeTab === 'privacy' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    Privacy
                  </CardTitle>
                  <CardDescription>
                    Guest data stays in this browser or device. Signed-in web accounts store data on the OrganizeMe server; Android accounts stay on the phone unless this build is connected to the shared account server.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Account data is separated by user. Device owners and server administrators may access stored data. Backups contain your information; keep them private.<br /><a href="./privacy.html" target="_blank" rel="noopener noreferrer" className="underline">Privacy information</a> · <a href="./delete-account.html" target="_blank" rel="noopener noreferrer" className="underline">Account deletion and recovery</a>
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
          {activeTab === 'data' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Download className="h-4 w-4" />
                    Backup
                  </CardTitle>
                  <CardDescription>
                    Save your folders, links, notes, relations, and settings to a backup file
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={handleExport} className="w-full">
                    <Download className="h-4 w-4 mr-2" /> Save backup
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Upload className="h-4 w-4" />
                    Restore
                  </CardTitle>
                  <CardDescription>
                    Choose a backup file or paste its contents. Restoring replaces your current data.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isMobileApp && <Button variant="outline" onClick={chooseBackup} className="w-full mb-3 whitespace-normal h-auto min-h-10">Choose backup file</Button>}
                  {!isMobileApp && <div className="mb-3 space-y-2"><Label htmlFor="backup-file">Choose backup file</Label><Input id="backup-file" type="file" accept=".json,application/json" onChange={event => { void readBackupFile(event.target.files?.[0]); event.target.value = ''; }} /></div>}
                  <Textarea
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="Paste your backup JSON here"
                    className="mb-2"
                  />
                  <Button onClick={handleImport} className="w-full" disabled={!importText.trim()}>
                    <Upload className="h-4 w-4 mr-2" /> Restore backup
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Trash2 className="h-4 w-4" />
                    Clear Data
                  </CardTitle>
                  <CardDescription>
                    Delete all organizer content in the current profile
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={handleClear} className="w-full" variant="destructive">
                    <Trash2 className="h-4 w-4 mr-2" /> Clear All Data
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
          {activeTab === 'about' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Info className="h-4 w-4" />
                    About OrganizeMe
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-2">
                    Less distraction. More direction. OrganizeMe brings your scattered links into one calm, organized space.<br />
                    <strong>Contact:</strong>
                  </p>
                  <ul className="text-sm text-muted-foreground mb-2 list-disc list-inside">
                    <li>Email: <a href="mailto:sltanukifile@gmail.com" className="underline">sltanukifile@gmail.com</a></li>
                    <li>Phone: <a href="tel:+25196929717" className="underline">+25196929717</a> / <a href="tel:+250794556282" className="underline">+250794556282</a></li>
                  </ul>
                  <div className="mt-4 text-xs text-muted-foreground">
                    Made with <Heart className="inline h-3 w-3 text-red-500 mx-1" /> by Sltanu Kifile
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
          {activeTab === 'help' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <HelpCircle className="h-4 w-4" />
                    How to Use
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-medium mb-1">Creating Folders</h4>
                      <p className="text-sm text-muted-foreground">
                        Click the + button to create a new folder. You can nest folders inside other folders for better organization.
                      </p>
                    </div>
                    <div>
                      <h4 className="font-medium mb-1">Adding Links</h4>
                      <p className="text-sm text-muted-foreground">
                        Click the + button on any folder to add links. Provide a name and URL for each link.
                      </p>
                    </div>
                    <div>
                      <h4 className="font-medium mb-1">Managing Content</h4>
                      <p className="text-sm text-muted-foreground">
                        Use the three-dot menu to edit or delete links and rename folders. To move a link, edit it and choose a different folder.
                      </p>
                    </div>
                    <div>
                      <h4 className="font-medium mb-1">Expanding Folders</h4>
                      <p className="text-sm text-muted-foreground">
                        Tap a folder to show or hide its links. Long-press the folder or use its three-dot button for options.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Keyboard Shortcuts</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Enter</span>
                      <span>Save in dialogs</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Escape</span>
                      <span>Close dialogs</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
