import * as FileSystem from 'expo-file-system';
import { BACKUP_DIR } from '../constants';

const backupRoot = `${FileSystem.documentDirectory}${BACKUP_DIR}/`;

/**
 * Manages backup copies of original images.
 * Originals are kept until the user explicitly approves the crop.
 */
const BackupManager = {
  /**
   * Ensure the backup directory exists.
   */
  async init() {
    const dirInfo = await FileSystem.getInfoAsync(backupRoot);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(backupRoot, { intermediates: true });
    }
  },

  /**
   * Create a backup of an original image.
   * Returns the backup file path.
   */
  async backupOriginal(originalUri, imageId) {
    await this.init();

    const ext = originalUri.split('.').pop().split('?')[0] || 'jpg';
    const backupPath = `${backupRoot}${imageId}.${ext}`;

    await FileSystem.copyAsync({
      from: originalUri,
      to: backupPath,
    });

    return backupPath;
  },

  /**
   * Restore an original image from backup.
   * Returns the backup file URI.
   */
  async getBackup(imageId) {
    await this.init();

    // Find any file with this imageId
    const files = await FileSystem.readDirectoryAsync(backupRoot);
    const match = files.find((f) => f.startsWith(imageId));
    if (match) {
      return `${backupRoot}${match}`;
    }
    return null;
  },

  /**
   * Delete a backup after the user approves the crop.
   */
  async deleteBackup(imageId) {
    const backupUri = await this.getBackup(imageId);
    if (backupUri) {
      const info = await FileSystem.getInfoAsync(backupUri);
      if (info.exists) {
        await FileSystem.deleteAsync(backupUri);
      }
    }
  },

  /**
   * Delete all backups (cleanup).
   */
  async deleteAllBackups() {
    const dirInfo = await FileSystem.getInfoAsync(backupRoot);
    if (dirInfo.exists) {
      await FileSystem.deleteAsync(backupRoot, { idempotent: true });
      await FileSystem.makeDirectoryAsync(backupRoot, { intermediates: true });
    }
  },

  /**
   * List all current backups.
   */
  async listBackups() {
    await this.init();
    const files = await FileSystem.readDirectoryAsync(backupRoot);
    return files.map((f) => ({
      filename: f,
      uri: `${backupRoot}${f}`,
      imageId: f.split('.')[0],
    }));
  },

  /**
   * Get backup storage size in bytes.
   */
  async getStorageUsed() {
    await this.init();
    const files = await FileSystem.readDirectoryAsync(backupRoot);
    let total = 0;
    for (const f of files) {
      const info = await FileSystem.getInfoAsync(`${backupRoot}${f}`);
      if (info.exists && info.size) {
        total += info.size;
      }
    }
    return total;
  },
};

export default BackupManager;
