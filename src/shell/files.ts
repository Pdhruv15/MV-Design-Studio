export type FileKind = 'project' | 'open' | 'package';
export interface FileBridge {
  open(kind: FileKind): Promise<{ file: string; text: string } | null>;
  save(request: { kind: FileKind; file?: string; suggested: string; text: string }): Promise<string | null>;
  pdf(request: { html: string; suggested: string }): Promise<string | null>;
}
declare global {
  interface Window { mvds?: FileBridge }
}
