export interface LinkItem {
  id: string;
  name: string;
  url: string;
  createdAt: Date;
  updatedAt: Date;
  dueDate?: Date | null;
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


export const storage = {
  get(email: string | null = null): AppData {
    try {
      const data = localStorage.getItem(getStorageKey(email));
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

  set(data: AppData, email: string | null = null): void {
    try {
      localStorage.setItem(getStorageKey(email), JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save data to localStorage:', error);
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
  },
};

export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};
