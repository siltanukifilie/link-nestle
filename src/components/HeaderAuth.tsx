import type { Profile } from './EditProfileDialog';
import { SupportMenuItems } from './SupportMenuItems';
import { LocalAccountMenu } from './LocalAccountMenu';
import { localMode } from '@/lib/local-mode';
import React, { useState, useEffect } from 'react';
import { LogIn, User, LogOut, Settings as SettingsIcon, MessageCircle, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { useToast } from '@/hooks/use-toast';

interface HeaderAuthProps {
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
  onSettingsClick: () => void;
  showNameInsteadOfEmail?: boolean;
}

export const HeaderAuth: React.FC<HeaderAuthProps> = ({ onSettingsClick, showNameInsteadOfEmail, profile, onProfileChange }) => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authTab, setAuthTab] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (localMode) return;
    // Get initial session
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
    };
    getSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === 'SIGNED_IN') {
        setAuthDialogOpen(false);
        setEmail('');
        setPassword('');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      toast({
        title: "Sign in failed",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Welcome back!",
        description: "You have been signed in successfully.",
      });
    }

    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
      },
    });

    if (error) {
      toast({
        title: "Sign up failed",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Account created!",
        description: "Please check your email to confirm your account.",
      });
    }

  setLoading(false);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) {
      toast({ title: "Google sign-in failed", description: error.message, variant: "destructive" });
    }
    setLoading(false);
  };

  const handleForgotPassword = async () => {
    if (!email) {
      toast({ title: "Enter your email", description: "Please enter your email to reset your password." });
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast({ title: "Reset failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Reset email sent", description: "Check your inbox for the password reset link." });
    }
    setLoading(false);
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) { toast({ title: 'Sign out failed', description: error.message, variant: 'destructive' }); return; }
    setUser(null);
    toast({ title: 'Signed out', description: 'You have been signed out successfully.' });
  };

  if (localMode) return <LocalAccountMenu onSettingsClick={onSettingsClick} profile={profile} onProfileChange={onProfileChange} />;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" aria-label="Open profile menu" className="gap-2 shrink-0 rounded-full border-primary/20">
            <User className="h-5 w-5" />
            <span className="hidden sm:inline">Profile</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="space-y-1">
            <p className="truncate">{user ? user.user_metadata?.full_name || 'My profile' : 'Guest profile'}</p>
            <p className="text-xs font-normal text-muted-foreground truncate">{user ? (showNameInsteadOfEmail ? 'Signed in' : user.email) : 'Saved in this browser'}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <SupportMenuItems />
          <DropdownMenuSeparator />
          {user ? <DropdownMenuItem onSelect={handleSignOut} className="text-destructive focus:text-destructive"><LogOut className="h-4 w-4 mr-2" />Sign out</DropdownMenuItem>
            : <DropdownMenuItem onSelect={() => setAuthDialogOpen(true)}><LogIn className="h-4 w-4 mr-2" />Sign in</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onSettingsClick}>
            <SettingsIcon className="h-4 w-4 mr-2" />Settings
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={authDialogOpen} onOpenChange={setAuthDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Welcome to OrganizeMe</DialogTitle>
          </DialogHeader>
          
          {localMode ? <div className="space-y-4">
            <p className="text-sm text-muted-foreground">You’re using OrganizeMe locally. Your links are saved in this browser.</p>
            <p className="text-sm text-muted-foreground">Sign-in and account syncing need a working cloud connection, which hasn’t been configured for this version yet.</p>
            <Button className="w-full" onClick={() => setAuthDialogOpen(false)}>Continue locally</Button>
          </div> : <Tabs value={authTab} onValueChange={setAuthTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Sign In</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>
            
            <TabsContent value="login" className="space-y-4">
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                  />
                </div>
                <div className="text-right">
                  <Button type="button" variant="link" className="px-0" onClick={handleForgotPassword}>
                    Forgot password?
                  </Button>
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Signing in...' : 'Sign In'}
                </Button>
                <Button type="button" variant="outline" className="w-full mt-2" onClick={handleGoogleSignIn} disabled={loading}>
                  Continue with Google
                </Button>
              </form>
            </TabsContent>
            
            <TabsContent value="signup" className="space-y-4">
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Creating account...' : 'Create Account'}
                </Button>
                <Button type="button" variant="outline" className="w-full mt-2" onClick={handleGoogleSignIn} disabled={loading}>
                  Continue with Google
                </Button>
              </form>
            </TabsContent>
          </Tabs>}
        </DialogContent>
      </Dialog>
    </>
  );
};