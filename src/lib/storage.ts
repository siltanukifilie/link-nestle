import { persistMobileStorage } from './mobile';
import { localMode } from './local-mode';
export interface LinkItem {
  id: string;
  name: string;
  url: string;
  description?: string;
  importance?: 'low' | 'normal' | 'high';
  createdAt: Date;
  updatedAt: Date;
  dueDate?: Date | null;
  reminderMinutes?: number | null;
}

export interface FolderItem {
  id: string;
  name: string;
  parentId: string | null;
  links: LinkItem[];
  subfolders: FolderItem[];
  createdAt: Date;
  updatedAt: Date;
  isExpanded?: boolean;
}

export interface NoteItem {
  id: string; title: string; text: string; color: 'yellow' | 'green' | 'blue' | 'pink' | 'purple'; createdAt: string; updatedAt: string;
}

export interface AppData {
  notes?: NoteItem[];
  folders: FolderItem[];
  settings: {
    linkSort?: 'original'|'title'|'newest'|'deadline'|'importance';
    profileName?: string;
    profilePhoto?: string;
    deadlineReminders?: boolean;
    deadlineLeadMinutes?: number;
    reminderEnabled?: boolean;
    reminderTime?: string;
    darkMode: boolean;
    email: string | null;
    syncEnabled: boolean;
    showNameInsteadOfEmail: boolean;
  };
}

function getStorageKey(email: string | null) {
  return email ? `link-organizer-data-${email}` : 'link-organizer-data';
}

export const defaultData: AppData = {
  folders: [],
  settings: {
    darkMode: false,
    email: null,
    syncEnabled: false,
    showNameInsteadOfEmail: false,
  },
};


export function ensureInbox(data: AppData): AppData {
  if (!localMode) return data;
  if (data.folders.some(folder => folder.name.trim().toLowerCase() === 'inbox')) return data;
  const now = new Date();
  return { ...data, folders: [{
    id: crypto.randomUUID(), name: 'Inbox', parentId: null, links: [], subfolders: [],
    createdAt: now, updatedAt: now, isExpanded: true
  }, ...data.folders] };
}


const unreadableKeys = new Set<string>();

export const storage = {
  get(email: string | null = null): AppData {
    try {
      const data = localStorage.getItem(getStorageKey(email));
      if (data) {
        const parsed = JSON.parse(data);
        // Convert date strings back to Date objects
        const convertDates = (item: FolderItem) => {
          if (item.createdAt) item.createdAt = new Date(item.createdAt);
          if (item.updatedAt) item.updatedAt = new Date(item.updatedAt);
          if (item.links) {
            item.links.forEach((link: LinkItem) => {
              link.createdAt = new Date(link.createdAt);
              link.updatedAt = new Date(link.updatedAt);
              if (link.dueDate) link.dueDate = new Date(link.dueDate);
            });
          }
          if (item.subfolders) {
            item.subfolders.forEach(convertDates);
          }
        };
        parsed.folders.forEach(convertDates);
        return ensureInbox({ ...defaultData, ...parsed });
      }
    } catch (error) {
      unreadableKeys.add(getStorageKey(email));
      console.error('Failed to load data from localStorage:', error);
    }
    return ensureInbox({ ...defaultData, folders: [], settings: { ...defaultData.settings } });
  },

  set(data: AppData, email: string | null = null): void {
    if (unreadableKeys.has(getStorageKey(email))) throw new Error('Saved data could not be read. It has been preserved. Restore a valid backup or recover the existing browser storage before continuing.');
    try {
      localStorage.setItem(getStorageKey(email), JSON.stringify(data));
      persistMobileStorage().catch(error => console.error("Native save failed", error));
    } catch (error) {
      console.error('Failed to save data to localStorage:', error);
      throw new Error('Changes could not be saved. Export a backup before closing the app.');
    }
  },

  export(email: string | null = null): string {
    const data = this.get(email);
    return JSON.stringify(data, null, 2);
  },

  import(jsonData: string, email: string | null = null): boolean {
    try {
      const data = JSON.parse(jsonData);
      if (data && typeof data === 'object') {
        const key = getStorageKey(email);
        if (unreadableKeys.has(key)) {
          // Preserve the original before an explicitly requested restore.
          const original = localStorage.getItem(key);
          if (original !== null) localStorage.setItem(`${key}-recovery-${Date.now()}`, original);
          unreadableKeys.delete(key);
        }
        this.set({ ...defaultData, ...data }, email);
        return true;
      }
    } catch (error) {
      console.error('Failed to import data:', error);
    }
    return false;
  },

  clear(email: string | null = null): void {
    localStorage.removeItem(getStorageKey(email));
    unreadableKeys.delete(getStorageKey(email));
    persistMobileStorage().catch(error => console.error("Native clear failed", error));
  },
};

export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};
