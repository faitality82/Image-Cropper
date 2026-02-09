export const SCREENS = {
  HOME: 'Home',
  PROCESSING: 'Processing',
  REVIEW: 'Review',
};

export const CROP_SETTINGS = {
  // Background detection: how many pixels to sample from each corner
  CORNER_SAMPLE_SIZE: 10,

  // Color distance threshold: pixels with distance > this from background are foreground
  // Range 0-441 (max RGB distance). Lower = more aggressive cropping.
  COLOR_DISTANCE_THRESHOLD: 35,

  // Edge detection threshold: Sobel magnitude above this counts as an edge
  EDGE_THRESHOLD: 30,

  // Shadow filtering: max saturation (0-255) to be considered a shadow
  SHADOW_MAX_SATURATION: 40,

  // Shadow filtering: min brightness relative to background (0-1)
  SHADOW_MIN_BRIGHTNESS_RATIO: 0.65,

  // Morphological operations kernel size
  MORPH_KERNEL_SIZE: 3,

  // Dilation iterations (connects nearby foreground regions)
  DILATE_ITERATIONS: 4,

  // Erosion iterations (removes noise after dilation)
  ERODE_ITERATIONS: 2,

  // Padding as percentage of image dimension (0-1)
  PADDING_PERCENT: 0.02,

  // Minimum crop region as percentage of image (reject if too small)
  MIN_REGION_PERCENT: 0.05,

  // Maximum analysis resolution (longest side) - for performance
  MAX_ANALYSIS_SIZE: 800,
};

export const BACKUP_DIR = 'autocrop_backups';

export const COLORS = {
  primary: '#6C63FF',
  primaryDark: '#5A52D5',
  success: '#4CAF50',
  danger: '#F44336',
  warning: '#FF9800',
  background: '#F5F5F5',
  surface: '#FFFFFF',
  text: '#212121',
  textSecondary: '#757575',
  border: '#E0E0E0',
  overlay: 'rgba(0,0,0,0.5)',
};
