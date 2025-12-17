
export enum ProcessingStatus {
  IDLE = 'IDLE',
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR',
  SKIPPED = 'SKIPPED'
}

export enum CaptionStyle {
  DESCRIPTIVE = 'Descriptive',
  ARTISTIC = 'Artistic',
  SOCIAL_MEDIA = 'Social Media',
  MINIMAL = 'Minimal',
  TRAVEL = 'Travel',
  FUNNY = 'Funny'
}

export enum AIProvider {
  GEMINI = 'google',
  OPENAI = 'openai',
  ANTHROPIC = 'anthropic'
}

export interface ImageFile {
  id: string;
  file: File;
  handle: FileSystemFileHandle;
  previewUrl: string;
  status: ProcessingStatus;
  originalCaption?: string;
  generatedCaption?: string;
  locationData?: LocationInfo;
  cameraModel?: string;
  dateTaken?: string;
  error?: string;
  mimeType: string;
  modifiedBlob?: Blob;
  provider?: AIProvider;
  model?: string;
}

export interface LocationInfo {
  latitude: number;
  longitude: number;
  label?: string; // e.g. "34.05 N, 118.25 W"
}

// File System Access API Types (often not included in default TS lib)
export interface FileSystemHandle {
  kind: 'file' | 'directory';
  name: string;
  isSameEntry(other: FileSystemHandle): Promise<boolean>;
}

export interface FileSystemFileHandle extends FileSystemHandle {
  kind: 'file';
  getFile(): Promise<File>;
  createWritable(options?: any): Promise<FileSystemWritableFileStream>;
}

export interface FileSystemDirectoryHandle extends FileSystemHandle {
  kind: 'directory';
  values(): AsyncIterableIterator<FileSystemHandle>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FileSystemDirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle>;
}

export interface FileSystemWritableFileStream extends WritableStream {
  write(data: any): Promise<void>;
  seek(position: number): Promise<void>;
  truncate(size: number): Promise<void>;
}
