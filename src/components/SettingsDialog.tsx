
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Settings, Moon, Sun, Mail, Download, Upload, Trash2, Info, HelpCircle, Github, Heart, Shield } from 'lucide-react';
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
  const [activeTab, setActiveTab] = useState<'general' | 'privacy' | 'data' | 'about' | 'help'>('general');
  const [importText, setImportText] = useState('');
  const [locked, setLocked] = useState(!!settings.password); // locked if password is set
  const [passwordInput, setPasswordInput] = useState('');
  const [lockError, setLockError] = useState('');
  const { toast } = useToast();

  // Handler for importing data
  const handleImport = () => {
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

  // Handler for exporting data
  const handleExport = () => {
    const data = onExportData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'link-nestle-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    toast({
      title: 'Export successful',
      description: 'Your data has been exported successfully.',
    });
  };

  // Handler for clearing data
  const handleClear = () => {
    onClearData();
    toast({
      title: 'Data cleared',
      description: 'All app data has been cleared.',
    });
  };

  // Lock screen logic
  if (locked && open) {
    return (
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" /> Enter Password
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              id="unlock-password"
              type="password"
              value={passwordInput}
              onChange={e => { setPasswordInput(e.target.value); setLockError(''); }}
              placeholder="Enter your password"
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter') handleUnlock(); }}
            />
            {lockError && <div className="text-xs text-red-500">{lockError}</div>}
            <Button className="w-full" onClick={handleUnlock}>OK</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  function handleUnlock() {
    if (passwordInput === (settings.password || '')) {
      setLocked(false);
      setPasswordInput('');
      setLockError('');
    } else {
      setLockError('Incorrect password.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" /> Settings
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-6">
          <div className="flex gap-2 mb-2">
            <Button variant={activeTab === 'general' ? 'default' : 'outline'} onClick={() => setActiveTab('general')}>General</Button>
            <Button variant={activeTab === 'privacy' ? 'default' : 'outline'} onClick={() => setActiveTab('privacy')}>Privacy</Button>
            <Button variant={activeTab === 'data' ? 'default' : 'outline'} onClick={() => setActiveTab('data')}>Data</Button>
            <Button variant={activeTab === 'about' ? 'default' : 'outline'} onClick={() => setActiveTab('about')}>About</Button>
            <Button variant={activeTab === 'help' ? 'default' : 'outline'} onClick={() => setActiveTab('help')}>Help</Button>
          </div>
          <Separator />
          {activeTab === 'general' && (
            <div className="space-y-6">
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
              <Card>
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
                        Sync your data across devices
                      </p>
                    </div>
                    <Switch
                      checked={settings.syncEnabled}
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
              </Card>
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
                    Your data is stored locally and can be synced securely with your account.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    All your folders and links are private and only accessible by you.
                  </p>
                  <div className="space-y-2">
                    <Label>Folder Passwords</Label>
                    <p className="text-xs text-muted-foreground">
                      You can set up a password for each folder individually from the folder options.
                    </p>
                  </div>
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
                    Export Data
                  </CardTitle>
                  <CardDescription>
                    Download a backup of your app data
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={handleExport} className="w-full">
                    <Download className="h-4 w-4 mr-2" /> Export
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Upload className="h-4 w-4" />
                    Import Data
                  </CardTitle>
                  <CardDescription>
                    Paste your backup data below and click Import
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="Paste your backup JSON here"
                    className="mb-2"
                  />
                  <Button onClick={handleImport} className="w-full" disabled={!importText.trim()}>
                    <Upload className="h-4 w-4 mr-2" /> Import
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
                    Permanently delete all app data from this device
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
                    OrganizeMe is a privacy-first app for organizing and sharing links and folders.<br />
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
                        Use the three-dot menu on folders and links to rename, move, or delete them.
                      </p>
                    </div>
                    <div>
                      <h4 className="font-medium mb-1">Expanding Folders</h4>
                      <p className="text-sm text-muted-foreground">
                        Click on folder names to expand or collapse them and view their contents.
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
      </DialogContent>
    </Dialog>
  );
};
