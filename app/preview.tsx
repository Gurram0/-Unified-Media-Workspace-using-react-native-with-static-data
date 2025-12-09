import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MediaItem } from '@/types/media';
import { deleteMediaItem } from '@/utils/mediaStorage';
import { Audio } from 'expo-av';
import Constants from 'expo-constants';
import { Image as ExpoImage } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const { width, height } = Dimensions.get('window');

export default function PreviewScreen() {
  const params = useLocalSearchParams<{ item: string }>();
  const router = useRouter();
  const [mediaItem, setMediaItem] = useState<MediaItem | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  // Check if running on simulator/emulator
  const isSimulator = Platform.OS === 'ios' 
    ? !Constants.isDevice // iOS simulator detection
    : !Constants.isDevice; // Android emulator detection

  useEffect(() => {
    if (params.item) {
      try {
        const item = JSON.parse(params.item) as MediaItem;
        setMediaItem(item);
      } catch (error) {
        console.error('Error parsing media item:', error);
      }
    }
  }, [params.item]);

  const loadAudio = useCallback(async () => {
    try {
      if (!mediaItem) return;

      setAudioError(null);

      // Set audio mode for playback
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      console.log('Loading audio from URI:', mediaItem.uri);

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: mediaItem.uri },
        { 
          shouldPlay: false,
          isMuted: false,
          volume: 1.0,
          rate: 1.0,
        }
      );

      setSound(newSound);
      soundRef.current = newSound;

      const status = await newSound.getStatusAsync();
      console.log('Audio status after load:', status);
      
      if (status.isLoaded) {
        setDuration(status.durationMillis || 0);
        console.log('Audio loaded successfully. Duration:', status.durationMillis, 'ms');
      } else {
        console.warn('Audio not loaded properly:', status);
        setAudioError('Audio file loaded but may not play correctly');
      }

      newSound.setOnPlaybackStatusUpdate(async (status) => {
        if (status.isLoaded) {
          setIsPlaying(status.isPlaying);
          setPosition(status.positionMillis || 0);
          if (status.didJustFinish) {
            setIsPlaying(false);
            setPosition(0);
            // Seek back to the beginning so it can play again
            try {
              await newSound.setPositionAsync(0);
            } catch (error) {
              console.error('Error seeking audio:', error);
            }
          }
        } else if ('error' in status) {
          console.error('Playback error:', status.error);
          setAudioError(`Playback error: ${status.error}`);
        }
      });
    } catch (error: any) {
      console.error('Error loading audio:', error);
      const errorMessage = error?.message || 'Unknown error';
      setAudioError(`Failed to load audio: ${errorMessage}`);
      
      if (isSimulator) {
        Alert.alert(
          'Simulator Limitation',
          'Audio playback may not work on simulators/emulators. Please test on a real device for full audio functionality.',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert('Error', `Failed to load audio file: ${errorMessage}`);
      }
    }
  }, [mediaItem, isSimulator]);

  useEffect(() => {
    if (mediaItem?.type === 'audio' && mediaItem.uri) {
      loadAudio();
    }

    return () => {
      // Cleanup: stop and unload sound when component unmounts or mediaItem changes
      if (soundRef.current) {
        soundRef.current.stopAsync().then(() => {
          soundRef.current?.unloadAsync();
        }).catch(() => {
          soundRef.current?.unloadAsync();
        });
        soundRef.current = null;
      }
    };
  }, [mediaItem, loadAudio]);

  const handlePlayPause = async () => {
    if (!sound) {
      Alert.alert('Error', 'Audio not loaded. Please try reloading the page.');
      return;
    }

    try {
      // Ensure audio mode is set for playback
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      if (isPlaying) {
        await sound.pauseAsync();
        console.log('Audio paused');
      } else {
        // If audio has finished (position is at or near the end), seek to beginning
        const status = await sound.getStatusAsync();
        if (status.isLoaded) {
          const currentPosition = status.positionMillis || 0;
          const audioDuration = status.durationMillis || 0;
          
          // If we're at the end (within 100ms), seek to beginning
          if (currentPosition >= audioDuration - 100) {
            await sound.setPositionAsync(0);
            setPosition(0);
          }
        }
        
        console.log('Playing audio...');
        await sound.playAsync();
        
        // Check status after playing
        setTimeout(async () => {
          const playStatus = await sound.getStatusAsync();
          console.log('Audio play status:', playStatus);
          if (playStatus.isLoaded && !playStatus.isPlaying && !isSimulator) {
            setAudioError('Audio may not be playing. Check device volume and audio settings.');
          }
        }, 500);
      }
    } catch (error: any) {
      console.error('Error playing/pausing audio:', error);
      const errorMessage = error?.message || 'Unknown error';
      setAudioError(`Playback error: ${errorMessage}`);
      
      if (isSimulator) {
        Alert.alert(
          'Simulator Limitation',
          'Audio playback may not work on simulators/emulators. Please test on a real device.',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert('Error', `Failed to play audio: ${errorMessage}. Please check your device volume.`);
      }
    }
  };

  const formatTime = (millis: number): string => {
    const totalSeconds = Math.floor(millis / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDelete = () => {
    if (!mediaItem) return;

    Alert.alert(
      'Delete Media',
      'Are you sure you want to delete this item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteMediaItem(mediaItem.uri);
            router.back();
          },
        },
      ]
    );
  };

  if (!mediaItem) {
    return (
      <ThemedView style={styles.container}>
        <Text>Loading...</Text>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {mediaItem.type === 'image' ? (
          <ExpoImage
            source={{ uri: mediaItem.uri }}
            style={styles.imagePreview}
            contentFit="contain"
          />
        ) : (
          <View style={styles.audioContainer}>
            <View style={styles.audioIconContainer}>
              <Text style={styles.audioIcon}>🎵</Text>
            </View>
            <TouchableOpacity
              style={styles.playButton}
              onPress={handlePlayPause}
            >
              <Text style={styles.playButtonText}>
                {isPlaying ? '⏸ Pause' : '▶ Play'}
              </Text>
            </TouchableOpacity>
            {isSimulator && (
              <View style={styles.warningContainer}>
                <Text style={styles.warningText}>
                  ⚠️ Audio may not work on simulators. Test on a real device.
                </Text>
              </View>
            )}
            {audioError && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{audioError}</Text>
              </View>
            )}
            {duration > 0 && (
              <View style={styles.audioInfo}>
                <Text style={styles.timeText}>
                  {formatTime(position)} / {formatTime(duration)}
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.metadataContainer}>
          <ThemedText type="subtitle" style={styles.metadataTitle}>
            Metadata
          </ThemedText>
          <View style={styles.metadataRow}>
            <Text style={styles.metadataLabel}>Filename:</Text>
            <Text style={styles.metadataValue}>{mediaItem.filename}</Text>
          </View>
          <View style={styles.metadataRow}>
            <Text style={styles.metadataLabel}>Type:</Text>
            <Text style={styles.metadataValue}>{mediaItem.type}</Text>
          </View>
          <View style={styles.metadataRow}>
            <Text style={styles.metadataLabel}>Size:</Text>
            <Text style={styles.metadataValue}>{formatFileSize(mediaItem.size)}</Text>
          </View>
          <View style={styles.metadataRow}>
            <Text style={styles.metadataLabel}>Created:</Text>
            <Text style={styles.metadataValue}>
              {new Date(mediaItem.createdAt).toLocaleString()}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDelete}
        >
          <Text style={styles.deleteButtonText}>Delete</Text>
        </TouchableOpacity>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  imagePreview: {
    width: width - 40,
    height: height * 0.5,
    marginBottom: 20,
  },
  audioContainer: {
    alignItems: 'center',
    padding: 40,
    marginBottom: 20,
  },
  audioIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  audioIcon: {
    fontSize: 64,
  },
  playButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    marginBottom: 16,
  },
  playButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  audioInfo: {
    marginTop: 8,
  },
  timeText: {
    fontSize: 14,
    opacity: 0.7,
  },
  warningContainer: {
    backgroundColor: '#FFF3CD',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  warningText: {
    color: '#856404',
    fontSize: 12,
    textAlign: 'center',
  },
  errorContainer: {
    backgroundColor: '#F8D7DA',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  errorText: {
    color: '#721C24',
    fontSize: 12,
    textAlign: 'center',
  },
  metadataContainer: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
  },
  metadataTitle: {
    marginBottom: 12,
    fontSize: 18,
    fontWeight: '600',
  },
  metadataRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  metadataLabel: {
    fontWeight: '600',
    width: 100,
  },
  metadataValue: {
    flex: 1,
  },
  deleteButton: {
    backgroundColor: '#F44336',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

