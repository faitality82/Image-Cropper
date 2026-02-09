import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Dimensions,
} from 'react-native';
import CropProcessor from '../components/CropProcessor';
import BackupManager from '../services/backupManager';
import { COLORS } from '../constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const THUMB_SIZE = 50;

/**
 * ProcessingScreen: Shows progress as images are auto-cropped one by one.
 * Each image is:
 * 1. Backed up (original preserved)
 * 2. Analyzed by the crop algorithm
 * 3. Cropped at full resolution
 *
 * When done, navigates to ReviewScreen with all results.
 */
export default function ProcessingScreen({ route, navigation }) {
  const { images } = route.params;
  const cropRef = useRef(null);
  const [processorReady, setProcessorReady] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [results, setResults] = useState([]);
  const [errors, setErrors] = useState([]);
  const [statusText, setStatusText] = useState('Initializing crop engine...');
  const isProcessing = useRef(false);

  const processAll = useCallback(async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;

    const allResults = [];
    const allErrors = [];

    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      setCurrentIndex(i);
      setStatusText(`Processing ${i + 1} of ${images.length}: ${image.fileName}`);

      try {
        // Step 1: Backup original
        setStatusText(`Backing up original ${i + 1}/${images.length}...`);
        const backupPath = await BackupManager.backupOriginal(image.uri, image.id);

        // Step 2: Auto-crop
        setStatusText(`Analyzing & cropping ${i + 1}/${images.length}...`);
        const cropResult = await cropRef.current.processImage(image.uri);

        allResults.push({
          ...image,
          croppedUri: cropResult.croppedUri,
          cropBounds: cropResult.cropBounds,
          backupPath,
          croppedWidth: cropResult.croppedWidth,
          croppedHeight: cropResult.croppedHeight,
          status: 'pending', // pending review
        });
        setResults([...allResults]);
      } catch (error) {
        allErrors.push({
          ...image,
          error: error.message,
        });
        setErrors([...allErrors]);
      }
    }

    setStatusText('Done!');
    setCurrentIndex(images.length);

    // Navigate to review screen
    setTimeout(() => {
      navigation.replace('Review', {
        results: allResults,
        errors: allErrors,
        originalImages: images,
      });
    }, 500);
  }, [images, navigation]);

  const onProcessorReady = useCallback(() => {
    setProcessorReady(true);
  }, []);

  useEffect(() => {
    if (processorReady && !isProcessing.current) {
      processAll();
    }
  }, [processorReady, processAll]);

  const progress = images.length > 0
    ? Math.max(0, currentIndex) / images.length
    : 0;

  const renderItem = useCallback(({ item, index }) => {
    let status = 'waiting';
    if (index < currentIndex) {
      const hasError = errors.find((e) => e.id === item.id);
      status = hasError ? 'error' : 'done';
    } else if (index === currentIndex) {
      status = 'processing';
    }

    return (
      <View style={styles.listItem}>
        <Image source={{ uri: item.uri }} style={styles.listThumb} />
        <View style={styles.listInfo}>
          <Text style={styles.listFileName} numberOfLines={1}>
            {item.fileName}
          </Text>
          <Text style={styles.listDims}>
            {item.width} x {item.height}
          </Text>
        </View>
        <View style={[styles.statusDot, styles[`status_${status}`]]} />
      </View>
    );
  }, [currentIndex, errors]);

  return (
    <View style={styles.container}>
      <CropProcessor ref={cropRef} onReady={onProcessorReady} />

      <View style={styles.header}>
        <Text style={styles.title}>Processing</Text>
        <Text style={styles.statusText}>{statusText}</Text>
      </View>

      {/* Progress bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {Math.max(0, currentIndex)} / {images.length}
        </Text>
      </View>

      {/* Image list with status */}
      <FlatList
        data={images}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
      />

      {errors.length > 0 && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>
            {errors.length} image{errors.length !== 1 ? 's' : ''} failed to process
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
  },
  statusText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginVertical: 12,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  progressText: {
    marginLeft: 12,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    minWidth: 50,
    textAlign: 'right',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  listThumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 6,
    backgroundColor: COLORS.border,
  },
  listInfo: {
    flex: 1,
    marginLeft: 12,
  },
  listFileName: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  listDims: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: 8,
  },
  status_waiting: {
    backgroundColor: COLORS.border,
  },
  status_processing: {
    backgroundColor: COLORS.warning,
  },
  status_done: {
    backgroundColor: COLORS.success,
  },
  status_error: {
    backgroundColor: COLORS.danger,
  },
  errorBanner: {
    backgroundColor: COLORS.danger,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  errorText: {
    color: '#FFF',
    fontSize: 13,
    textAlign: 'center',
  },
});
