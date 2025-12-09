import { Audio } from 'expo-av';

let recording: Audio.Recording | null = null;
let isPaused = false;

export const startRecording = async (): Promise<boolean> => {
  try {
    const { status } = await Audio.requestPermissionsAsync();
    if (status !== 'granted') {
      alert('Sorry, we need microphone permissions!');
      return false;
    }

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });

    const { recording: newRecording } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY
    );
    
    recording = newRecording;
    isPaused = false;
    return true;
  } catch (error) {
    console.error('Failed to start recording:', error);
    return false;
  }
};

export const pauseRecording = async (): Promise<boolean> => {
  try {
    if (recording && !isPaused) {
      await recording.pauseAsync();
      isPaused = true;
      return true;
    }
    return false;
  } catch (error) {
    console.error('Failed to pause recording:', error);
    return false;
  }
};

export const resumeRecording = async (): Promise<boolean> => {
  try {
    if (recording && isPaused) {
      await recording.startAsync();
      isPaused = false;
      return true;
    }
    return false;
  } catch (error) {
    console.error('Failed to resume recording:', error);
    return false;
  }
};

export const stopRecording = async (): Promise<string | null> => {
  try {
    if (!recording) {
      return null;
    }

    const status = await recording.getStatusAsync();
    await recording.stopAndUnloadAsync();
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
    });

    const uri = recording.getURI();
    recording = null;
    isPaused = false;

    // Return the original URI - saveMediaItem will handle copying to media directory
    if (uri && status.durationMillis) {
      return uri;
    }

    return null;
  } catch (error) {
    console.error('Failed to stop recording:', error);
    recording = null;
    isPaused = false;
    return null;
  }
};

export const getRecordingStatus = () => {
  return {
    isRecording: recording !== null && !isPaused,
    isPaused: isPaused,
  };
};
