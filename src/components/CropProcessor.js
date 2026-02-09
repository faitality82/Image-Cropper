import React, { useRef, useCallback, useImperativeHandle, forwardRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import getCropAlgorithmHtml from '../services/cropAlgorithmHtml';
import { CROP_SETTINGS } from '../constants';

/**
 * CropProcessor: Hidden WebView that runs the auto-crop algorithm.
 *
 * Usage:
 *   const ref = useRef();
 *   ref.current.processImage(uri) => Promise<{ croppedUri, cropBounds }>
 */
const CropProcessor = forwardRef(({ onReady }, ref) => {
  const webViewRef = useRef(null);
  const [isReady, setIsReady] = useState(false);
  const pendingResolve = useRef(null);
  const pendingReject = useRef(null);

  const handleMessage = useCallback(async (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);

      if (data.ready) {
        setIsReady(true);
        if (onReady) onReady();
        return;
      }

      if (data.success && pendingResolve.current) {
        pendingResolve.current(data);
        pendingResolve.current = null;
        pendingReject.current = null;
      } else if (!data.success && pendingReject.current) {
        pendingReject.current(new Error(data.error || 'Unknown crop error'));
        pendingResolve.current = null;
        pendingReject.current = null;
      }
    } catch (e) {
      if (pendingReject.current) {
        pendingReject.current(e);
        pendingResolve.current = null;
        pendingReject.current = null;
      }
    }
  }, [onReady]);

  /**
   * Analyze an image to find crop bounds.
   * Returns { cropBounds: { x, y, width, height } }
   */
  const analyzeImage = useCallback((imageUri) => {
    return new Promise(async (resolve, reject) => {
      try {
        // Read the image as base64
        const base64 = await FileSystem.readAsStringAsync(imageUri, {
          encoding: FileSystem.EncodingType.Base64,
        });

        // Determine image type from URI
        const ext = imageUri.split('.').pop().toLowerCase();
        const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
        const dataUri = `data:${mimeType};base64,${base64}`;

        pendingResolve.current = resolve;
        pendingReject.current = reject;

        // Set a timeout in case the WebView doesn't respond
        const timeout = setTimeout(() => {
          if (pendingReject.current) {
            pendingReject.current(new Error('Crop analysis timed out'));
            pendingResolve.current = null;
            pendingReject.current = null;
          }
        }, 30000);

        const originalResolve = pendingResolve.current;
        pendingResolve.current = (data) => {
          clearTimeout(timeout);
          originalResolve(data);
        };

        const settings = {
          maxAnalysisSize: CROP_SETTINGS.MAX_ANALYSIS_SIZE,
          cornerSampleSize: CROP_SETTINGS.CORNER_SAMPLE_SIZE,
          colorDistanceThreshold: CROP_SETTINGS.COLOR_DISTANCE_THRESHOLD,
          edgeThreshold: CROP_SETTINGS.EDGE_THRESHOLD,
          shadowMaxSaturation: CROP_SETTINGS.SHADOW_MAX_SATURATION,
          shadowMinBrightnessRatio: CROP_SETTINGS.SHADOW_MIN_BRIGHTNESS_RATIO,
          morphKernelSize: CROP_SETTINGS.MORPH_KERNEL_SIZE,
          dilateIterations: CROP_SETTINGS.DILATE_ITERATIONS,
          erodeIterations: CROP_SETTINGS.ERODE_ITERATIONS,
          paddingPercent: CROP_SETTINGS.PADDING_PERCENT,
          minRegionPercent: CROP_SETTINGS.MIN_REGION_PERCENT,
        };

        const js = `processImage('${dataUri}', ${JSON.stringify(settings)}); true;`;
        webViewRef.current?.injectJavaScript(js);
      } catch (e) {
        reject(e);
      }
    });
  }, []);

  /**
   * Full pipeline: analyze image, then crop it.
   * Returns { croppedUri, cropBounds, originalUri }
   */
  const processImage = useCallback(async (imageUri) => {
    const analysis = await analyzeImage(imageUri);

    if (!analysis.cropBounds) {
      throw new Error('No crop bounds detected');
    }

    const { x, y, width, height } = analysis.cropBounds;

    // Use expo-image-manipulator to perform the actual crop at full resolution
    const result = await ImageManipulator.manipulateAsync(
      imageUri,
      [{ crop: { originX: x, originY: y, width, height } }],
      { compress: 0.95, format: ImageManipulator.SaveFormat.JPEG }
    );

    return {
      croppedUri: result.uri,
      cropBounds: analysis.cropBounds,
      originalUri: imageUri,
      croppedWidth: result.width,
      croppedHeight: result.height,
    };
  }, [analyzeImage]);

  useImperativeHandle(ref, () => ({
    processImage,
    analyzeImage,
    isReady,
  }), [processImage, analyzeImage, isReady]);

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        source={{ html: getCropAlgorithmHtml() }}
        onMessage={handleMessage}
        javaScriptEnabled={true}
        originWhitelist={['*']}
        style={styles.webview}
      />
    </View>
  );
});

CropProcessor.displayName = 'CropProcessor';

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    overflow: 'hidden',
  },
  webview: {
    width: 1,
    height: 1,
  },
});

export default CropProcessor;
