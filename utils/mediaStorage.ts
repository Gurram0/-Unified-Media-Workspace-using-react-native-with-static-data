import * as FileSystem from 'expo-file-system/legacy';
import { MediaItem } from '@/types/media';

const MEDIA_DIR = `${FileSystem.documentDirectory}media/`;

export const ensureMediaDirectory = async () => {
  const dirInfo = await FileSystem.getInfoAsync(MEDIA_DIR);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(MEDIA_DIR, { intermediates: true });
  }
};

export const saveMediaItem = async (uri: string, type: 'image' | 'audio', metadata?: any): Promise<MediaItem> => {
  await ensureMediaDirectory();
  
  const timestamp = Date.now();
  const extension = type === 'image' ? 'jpg' : 'm4a';
  const filename = `${type}_${timestamp}.${extension}`;
  const destUri = `${MEDIA_DIR}${filename}`;
  
  await FileSystem.copyAsync({
    from: uri,
    to: destUri,
  });
  
  const fileInfo = await FileSystem.getInfoAsync(destUri);
  const size = fileInfo.exists && 'size' in fileInfo ? fileInfo.size : 0;
  
  const mediaItem: MediaItem = {
    id: `media_${timestamp}`,
    uri: destUri,
    type,
    filename,
    size,
    createdAt: new Date(timestamp).toISOString(),
    ...metadata,
  };
  
  return mediaItem;
};

export const deleteMediaItem = async (uri: string): Promise<void> => {
  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    if (fileInfo.exists) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch (error) {
    console.error('Error deleting media item:', error);
  }
};

export const getAllMediaItems = async (): Promise<MediaItem[]> => {
  await ensureMediaDirectory();
  
  try {
    const files = await FileSystem.readDirectoryAsync(MEDIA_DIR);
    const mediaItems: MediaItem[] = [];
    
    for (const file of files) {
      const fileUri = `${MEDIA_DIR}${file}`;
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      
      if (fileInfo.exists && 'size' in fileInfo) {
        const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(file);
        const isAudio = /\.(m4a|aac|wav|mp3)$/i.test(file);
        
        if (isImage || isAudio) {
          const timestamp = parseInt(file.split('_')[1]?.split('.')[0] || '0');
          mediaItems.push({
            id: `media_${timestamp}`,
            uri: fileUri,
            type: isImage ? 'image' : 'audio',
            filename: file,
            size: fileInfo.size || 0,
            createdAt: new Date(timestamp).toISOString(),
          });
        }
      }
    }
    
    return mediaItems.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    console.error('Error reading media items:', error);
    return [];
  }
};

