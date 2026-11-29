export const STORAGE_PORT = Symbol('STORAGE_PORT');

export interface StoredObject {
  key: string;
  url: string;
}

export interface StoragePort {
  putObject(
    key: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<StoredObject>;
  deleteObject(key: string): Promise<void>;
}
