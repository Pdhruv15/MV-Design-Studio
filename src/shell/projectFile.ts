import { migrateProject } from '../model/projectMigrate';
import { checkProjectShape } from '../model/projectValidate';
import type { Project } from '../types';

export function readProject(text: string, file: string): Project {
  return migrateProject(checkProjectShape(JSON.parse(text), file), file);
}
export const writeProject = (project: Project): string => `${JSON.stringify(project, null, 1)}\n`;
