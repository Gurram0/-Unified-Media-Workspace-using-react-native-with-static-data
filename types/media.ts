export type MediaItem = {
  id: string;
  uri: string;
  type: 'image' | 'audio';
  filename: string;
  size: number;
  createdAt: string;
  duration?: number; 
};

