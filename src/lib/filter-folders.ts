import type { FolderItem } from './storage';
export type ImportanceFilter = 'all' | 'low' | 'normal' | 'high';
export function filterFolders(folders: FolderItem[], search: string, importance: ImportanceFilter): FolderItem[] {
  const query = search.trim().toLowerCase();
  if (!query && importance === 'all') return folders;
  const visit = (folder: FolderItem, parentMatches = false): FolderItem | null => {
    const folderMatches = parentMatches || (!!query && folder.name.toLowerCase().includes(query));
    const links = folder.links.filter(link =>
      (importance === 'all' || (link.importance || 'normal') === importance) &&
      (!query || folderMatches || `${link.name} ${link.url} ${link.description || ''}`.toLowerCase().includes(query))
    );
    const subfolders = folder.subfolders.map(child => visit(child, folderMatches)).filter((item): item is FolderItem => item !== null);
    return links.length || subfolders.length || (folderMatches && importance === 'all')
      ? { ...folder, links, subfolders, isExpanded: true } : null;
  };
  return folders.map(folder => visit(folder)).filter((item): item is FolderItem => item !== null);
}
