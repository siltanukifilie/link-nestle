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
  const { toast } = useToast();

  const handleExport = () => {
    try {
      const data = onExportData();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `link-organizer-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({
        title: "Export successful",
        description: "Your data has been exported successfully.",
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: "Failed to export your data. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleImport = () => {
    if (!importText.trim()) {
      toast({
        title: "No data to import",
        description: "Please paste your backup data in the text area.",
        variant: "destructive",
      });
      return;
    }

    const success = onImportData(importText);
    if (success) {
      setImportText('');
      toast({
        title: "Import successful",
        description: "Your data has been imported successfully.",
      });
    } else {
      toast({
        title: "Import failed",
        description: "Invalid backup data. Please check the format and try again.",
        variant: "destructive",
      });
    }
  };

  const handleClear = () => {
    if (confirm('Are you sure you want to clear all data? This action cannot be undone.')) {
      onClearData();
      toast({
        title: "Data cleared",
        description: "All your data has been cleared.",
      });
    }
  };

  const tabs = [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'privacy', label: 'Privacy', icon: Shield },
    { id: 'data', label: 'Data', icon: Download },
    { id: 'about', label: 'About', icon: Info },
    { id: 'help', label: 'Help', icon: HelpCircle },
  ] as const;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden animate-scale-in">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-primary" />
            Settings
          </DialogTitle>
        </DialogHeader>

        <div className="flex h-[500px]">
          {/* Sidebar */}
          <div className="w-48 border-r border-border pr-4">
            <nav className="space-y-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-md transition-smooth ${
                      activeTab === tab.id
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Content */}
          <div className="flex-1 pl-6 overflow-y-auto">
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
                        <Label>Sync (Coming Soon)</Label>
                        <p className="text-sm text-muted-foreground">
                          Sync your data across devices
                        </p>
                      </div>
                      <Switch
                        checked={settings.syncEnabled}
                        onCheckedChange={(checked) => onUpdateSettings({ syncEnabled: checked })}
                        disabled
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
                      Privacy & Security
                    </CardTitle>
                    <CardDescription>Control what is shown in the UI</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label htmlFor="show-name">Show name instead of email</Label>
                        <p className="text-sm text-muted-foreground">When enabled, the header shows your name or a generic label instead of your email.</p>
                      </div>
                      <Switch
                        id="show-name"
                        checked={settings.showNameInsteadOfEmail}
                        onCheckedChange={(checked) => onUpdateSettings({ showNameInsteadOfEmail: checked })}
                      />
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
                      Download a backup of all your folders and links
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button onClick={handleExport} className="w-full">
                      <Download className="h-4 w-4 mr-2" />
                      Export as JSON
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
                      Restore from a backup file
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Textarea
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder="Paste your backup JSON data here..."
                      rows={6}
                    />
                    <Button onClick={handleImport} className="w-full" disabled={!importText.trim()}>
                      <Upload className="h-4 w-4 mr-2" />
                      Import Data
                    </Button>
                  </CardContent>
                </Card>

                <Card className="border-destructive">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-destructive">
                      <Trash2 className="h-4 w-4" />
                      Clear All Data
                    </CardTitle>
                    <CardDescription>
                      Permanently delete all folders and links
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      onClick={handleClear} 
                      variant="destructive" 
                      className="w-full"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Clear All Data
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
                      <Heart className="h-4 w-4 text-red-500" />
                      Link Organizer
                    </CardTitle>
                    <CardDescription>Version 1.0.0</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      A modern, beautiful link organization app that helps you manage your bookmarks 
                      with nested folders and intuitive organization.
                    </p>
                    
                    <Separator />
                    
                    <div className="space-y-2">
                      <h4 className="font-medium">Features</h4>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        <li>• Unlimited nested folders</li>
                        <li>• Fast link management</li>
                        <li>• Dark/light mode support</li>
                        <li>• Export/import functionality</li>
                        <li>• Material Design 3 inspired UI</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div className="space-y-2">
                      <h4 className="font-medium">Built with</h4>
                      <p className="text-sm text-muted-foreground">
                        React, TypeScript, Tailwind CSS, and Lovable
                      </p>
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
        </div>
      </DialogContent>
    </Dialog>
  );
};