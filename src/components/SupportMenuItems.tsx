import { Coffee, Star } from 'lucide-react';
import { DropdownMenuItem } from './ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { openExternalLink } from '@/lib/mobile';

const supportOptions = [
  { label: 'Rate the app', icon: Star, url: import.meta.env.VITE_PLAY_STORE_URL, message: 'Rating will be available when OrganizeMe is published on Google Play.' },
  { label: 'Buy me a coffee', icon: Coffee, url: import.meta.env.VITE_COFFEE_URL, message: 'The OrganizeMe support page is coming soon.' },
];

export function SupportMenuItems() {
  const { toast } = useToast();
  return <>{supportOptions.map(({ label, icon: Icon, url, message }) => {
    let destination = '';
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') destination = parsed.href;
    } catch { /* Unconfigured links remain visibly unavailable. */ }
    return <DropdownMenuItem key={label} onSelect={() => {
      if (!destination) {
        toast({ title: 'Coming soon', description: message });
        return;
      }
      void openExternalLink(destination).catch(() => toast({
        title: 'Could not open page', description: 'Please try again.', variant: 'destructive',
      }));
    }}>
      <Icon className="h-4 w-4 mr-2" />
      <span>{label}</span>
      {!destination && <span className="ml-auto pl-2 text-[10px] text-muted-foreground">Coming soon</span>}
    </DropdownMenuItem>;
  })}</>;
}
