import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MediaItem } from '@/types/media';
import { pauseRecording, resumeRecording, startRecording, stopRecording } from '@/utils/audioUtils';
import { captureImage, pickImageFromGallery } from '@/utils/imageUtils';
import { deleteMediaItem, getAllMediaItems, saveMediaItem } from '@/utils/mediaStorage';
import { handleShareIntent } from '@/utils/shareIntent';
import { Image as ExpoImage } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function MediaWorkspace() {
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const router = useRouter();

  const loadMediaItems = async () => {
    setLoading(true);
    try {
      const items = await getAllMediaItems();
      setMediaItems(items);
    } catch (error) {
      console.error('Error loading media items:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadMediaItems();
    }, [])
  );

  useEffect(() => {
    // Handle share intent on Android
    if (Platform.OS === 'android') {
      const processShareIntent = async () => {
        try {
          await handleShareIntent();
          loadMediaItems(); // Reload to show the new item
        } catch (error) {
          console.error('Error processing share intent:', error);
        }
      };
      processShareIntent();
    }
  }, []);

  const handleCaptureImage = async () => {
    const uri = await captureImage();
    if (uri) {
      const mediaItem = await saveMediaItem(uri, 'image');
      setMediaItems(prev => [mediaItem, ...prev]);
    }
  };

  const handleUploadImage = async () => {
    const uri = await pickImageFromGallery();
    if (uri) {
      const mediaItem = await saveMediaItem(uri, 'image');
      setMediaItems(prev => [mediaItem, ...prev]);
    }
  };

  const handleStartRecording = async () => {
    const success = await startRecording();
    if (success) {
      setRecordingState('recording');
    }
  };

  const handlePauseRecording = async () => {
    const success = await pauseRecording();
    if (success) {
      setRecordingState('paused');
    }
  };

  const handleResumeRecording = async () => {
    const success = await resumeRecording();
    if (success) {
      setRecordingState('recording');
    }
  };

  const handleStopRecording = async () => {
    const uri = await stopRecording();
    if (uri) {
      const mediaItem = await saveMediaItem(uri, 'audio');
      setMediaItems(prev => [mediaItem, ...prev]);
    }
    setRecordingState('idle');
  };

  const handleDeleteItem = (item: MediaItem) => {
    Alert.alert(
      'Delete Media',
      'Are you sure you want to delete this item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteMediaItem(item.uri);
            setMediaItems(prev => prev.filter(i => i.id !== item.id));
          },
        },
      ]
    );
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const renderMediaItem = ({ item }: { item: MediaItem }) => {
    return (
      <TouchableOpacity
        style={styles.mediaItem}
        onPress={() => {
          router.push({
            pathname: '/preview',
            params: { item: JSON.stringify(item) },
          });
        }}
        onLongPress={() => handleDeleteItem(item)}
      >
        {item.type === 'image' ? (
          <ExpoImage
            source={{ uri: item.uri }}
            style={styles.mediaThumbnail}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.mediaThumbnail, styles.audioThumbnail]}>
            <Text style={styles.audioIcon}>🎵</Text>
          </View>
        )}
        <View style={styles.mediaInfo}>
          <Text style={styles.mediaFilename} numberOfLines={1}>
            {item.filename}
          </Text>
          <Text style={styles.mediaSize}>{formatFileSize(item.size)}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ThemedView style={styles.container}>
      <View style={styles.header}>
        <ThemedText type="title" style={styles.title}>
          Media Workspace
        </ThemedText>
      </View>

      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.actionButton, styles.captureButton]}
          onPress={handleCaptureImage}
        >
          <Text style={styles.actionButtonText}>📷 Capture</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.uploadButton]}
          onPress={handleUploadImage}
        >
          <Text style={styles.actionButtonText}>📁 Upload</Text>
        </TouchableOpacity>
        {recordingState === 'idle' ? (
          <TouchableOpacity
            style={[styles.actionButton, styles.recordButton]}
            onPress={handleStartRecording}
          >
            <Text style={styles.actionButtonText}>🎤 Record</Text>
          </TouchableOpacity>
        ) : recordingState === 'recording' ? (
          <>
            <TouchableOpacity
              style={[styles.actionButton, styles.pauseButton]}
              onPress={handlePauseRecording}
            >
              <Text style={styles.actionButtonText}>⏸ Pause</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.stopButton]}
              onPress={handleStopRecording}
            >
              <Text style={styles.actionButtonText}>⏹ Stop</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.actionButton, styles.resumeButton]}
              onPress={handleResumeRecording}
            >
              <Text style={styles.actionButtonText}>▶ Resume</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.stopButton]}
              onPress={handleStopRecording}
            >
              <Text style={styles.actionButtonText}>⏹ Stop</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" />
        </View>
      ) : mediaItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No media items yet</Text>
          <Text style={styles.emptySubtext}>Capture, upload, or share media to get started</Text>
        </View>
      ) : (
        <FlatList
          data={mediaItems}
          renderItem={renderMediaItem}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.listContainer}
          columnWrapperStyle={styles.row}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  actionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  actionButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
  },
  captureButton: {
    backgroundColor: '#4CAF50',
  },
  uploadButton: {
    backgroundColor: '#2196F3',
  },
  recordButton: {
    backgroundColor: '#F44336',
  },
  pauseButton: {
    backgroundColor: '#FF9800',
  },
  resumeButton: {
    backgroundColor: '#4CAF50',
  },
  stopButton: {
    backgroundColor: '#F44336',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    opacity: 0.6,
    textAlign: 'center',
  },
  listContainer: {
    padding: 8,
  },
  row: {
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  mediaItem: {
    width: '48%',
    marginBottom: 16,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f5f5f5',
  },
  mediaThumbnail: {
    width: '100%',
    height: 150,
    backgroundColor: '#e0e0e0',
  },
  audioThumbnail: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  audioIcon: {
    fontSize: 48,
  },
  mediaInfo: {
    padding: 8,
  },
  mediaFilename: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  mediaSize: {
    fontSize: 10,
    opacity: 0.6,
  },
});
