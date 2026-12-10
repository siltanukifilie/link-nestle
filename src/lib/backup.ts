import { z } from 'zod';
const date = z.string().refine(value => !isNaN(Date.parse(value)));
const link = z.object({
  id: z.string().min(1), name: z.string(),
  url: z.string().url().refine(value => /^https?:\/\//i.test(value)),
  createdAt: date, updatedAt: date, dueDate: date.nullish(),
  importance: z.enum(['low', 'normal', 'high']).optional(), description: z.string().optional(),
  reminderMinutes: z.number().nonnegative().finite().nullish(),
});
const folder: z.ZodTypeAny = z.lazy(() => z.object({
  id: z.string().min(1), name: z.string(), parentId: z.string().nullable(),
  createdAt: date, updatedAt: date, isExpanded: z.boolean().optional(),
  links: z.array(link), subfolders: z.array(folder),
}));
const relation = z.object({
  id: z.string(), sourceType: z.enum(['link','folder']), sourceId: z.string(), sourceName: z.string(),
  targetType: z.enum(['link','folder']), targetId: z.string(), targetName: z.string(),
  relationType: z.enum(['reference','related','parent-child']),
});
const backup = z.object({
  folders: z.array(folder),
  notes: z.array(z.object({id:z.string().min(1),title:z.string().max(200),text:z.string().max(100000),color:z.enum(['yellow','green','blue','pink','purple']),createdAt:date,updatedAt:date})).optional(),
  settings: z.object({
    linkSort: z.enum(['original','title','newest','deadline','importance']).optional(),
    profileName: z.string().max(80).optional(),
    profilePhoto: z.string().max(100000).refine(value => value === '' || /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value)).optional(),
    darkMode: z.boolean(), email: z.string().nullable(), syncEnabled: z.boolean(), showNameInsteadOfEmail: z.boolean(),
    deadlineReminders: z.boolean().optional(), deadlineLeadMinutes: z.number().nonnegative().finite().optional(),
    reminderEnabled: z.boolean().optional(), reminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  }),
  relations: z.array(relation).default([]),
});
export function parseBackup(text: string) {
  if (text.length > 10 * 1024 * 1024) throw new Error('Backup exceeds 10 MB');
  const parsed=JSON.parse(text);
  // Bound nesting before recursive schema parsing to avoid stack exhaustion.
  const stack=[{value:parsed,depth:0}]; let count=0;
  while(stack.length){const {value,depth}=stack.pop()!;if(++count>150000||depth>100)throw new Error('Backup is too complex');if(value&&typeof value==='object')for(const child of Object.values(value))stack.push({value:child,depth:depth+1});}
  return backup.parse(parsed);
}
