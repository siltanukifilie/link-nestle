export interface LinkItem {
  id: string;
  name: string;
  url: string;
  createdAt: Date;
  updatedAt: Date;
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

export interface AppData {
  folders: FolderItem[];
  settings: {
    darkMode: boolean;
    email: string | null;
    syncEnabled: boolean;
    showNameInsteadOfEmail: boolean;
  };
}

const STORAGE_KEY = 'link-organizer-data';

export const defaultData: AppData = {
  folders: [],
  settings: {
    darkMode: false,
    email: null,
    syncEnabled: false,
    showNameInsteadOfEmail: false,
  },
};

export const storage = {
  get(): AppData {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        // Convert date strings back to Date objects
        const convertDates = (item: any) => {
          if (item.createdAt) item.createdAt = new Date(item.createdAt);
          if (item.updatedAt) item.updatedAt = new Date(item.updatedAt);
          if (item.links) {
            item.links.forEach((link: any) => {
              link.createdAt = new Date(link.createdAt);
              link.updatedAt = new Date(link.updatedAt);
            });
          }
          if (item.subfolders) {
            item.subfolders.forEach(convertDates);
          }
        };
        parsed.folders.forEach(convertDates);
        return { ...defaultData, ...parsed };
      }
    } catch (error) {
      console.error('Failed to load data from localStorage:', error);
    }
    return defaultData;
  },

  set(data: AppData): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save data to localStorage:', error);
    }
  },

  export(): string {
    const data = this.get();
    return JSON.stringify(data, null, 2);
  },

  import(jsonData: string): boolean {
    try {
      const data = JSON.parse(jsonData);
      if (data && typeof data === 'object') {
        this.set({ ...defaultData, ...data });
        return true;
      }
    } catch (error) {
      console.error('Failed to import data:', error);
    }
    return false;
  },

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  },
};

export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};
