import * as Linking from 'expo-linking';
import { Platform, AppState } from 'react-native';
import { saveMediaItem } from './mediaStorage';

export const handleShareIntent = async (): Promise<void> => {
  if (Platform.OS !== 'android') {
    return;
  }

  try {
    const initialUrl = await Linking.getInitialURLAsync();
    
    if (initialUrl) {
      if (initialUrl.startsWith('content://') || initialUrl.startsWith('file://')) {
        const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(initialUrl) || 
                       initialUrl.includes('image/');
        const isAudio = /\.(m4a|aac|wav|mp3|ogg)$/i.test(initialUrl) || 
                       initialUrl.includes('audio/');
        
        if (isImage || isAudio) {
          await saveMediaItem(initialUrl, isImage ? 'image' : 'audio');
        }
      }
    }
  } catch (error) {
    console.log('Share intent not available or already processed');
  }
};

export const setupShareIntentListener = (callback: (uri: string) => void) => {
  const subscription = Linking.addEventListener('url', ({ url }) => {
    if (url && (url.startsWith('content://') || url.startsWith('file://'))) {
      callback(url);
    }
  });

  return () => {
    subscription.remove();
  };
};
