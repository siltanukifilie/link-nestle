import groups from '../data/demo-links.json';
import type { AccountData } from './account';
export const DEMO_EMAIL = 'demo@gmail.com';
export function createDemoData(): AccountData {
  const now = new Date();
  return {
    folders: groups.map((group, index) => ({
      id: `demo-folder-${index}`, name: group.name, parentId: null, createdAt: now, updatedAt: now,
      isExpanded: false, subfolders: [],
      links: group.links.map(([name, url, description], linkIndex) => ({
        id: `demo-link-${index}-${linkIndex}`, name, url, description,
        importance: 'normal', reminderMinutes: null, createdAt: now, updatedAt: now,
      })),
    })),
    relations: [], settings: {darkMode: false, email: null, syncEnabled: false, showNameInsteadOfEmail: false},
  };
}
