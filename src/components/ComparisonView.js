import React, { useState } from 'react';
import {
  View,
  Image,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { COLORS } from '../constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const IMAGE_MAX_HEIGHT = SCREEN_WIDTH * 0.9;

/**
 * Side-by-side or toggle comparison view for before/after crop.
 */
export default function ComparisonView({ originalUri, croppedUri, cropBounds }) {
  const [showOriginal, setShowOriginal] = useState(false);

  const displayUri = showOriginal ? originalUri : croppedUri;
  const label = showOriginal ? 'Original' : 'Cropped';

  return (
    <View style={styles.container}>
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: displayUri }}
          style={styles.image}
          resizeMode="contain"
        />
        <View style={styles.labelBadge}>
          <Text style={styles.labelText}>{label}</Text>
        </View>
      </View>

      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, !showOriginal && styles.toggleBtnActive]}
          onPress={() => setShowOriginal(false)}
        >
          <Text style={[styles.toggleText, !showOriginal && styles.toggleTextActive]}>
            Cropped
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, showOriginal && styles.toggleBtnActive]}
          onPress={() => setShowOriginal(true)}
        >
          <Text style={[styles.toggleText, showOriginal && styles.toggleTextActive]}>
            Original
          </Text>
        </TouchableOpacity>
      </View>

      {cropBounds && (
        <Text style={styles.infoText}>
          Crop: {cropBounds.width} x {cropBounds.height} @ ({cropBounds.x}, {cropBounds.y})
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  imageContainer: {
    width: SCREEN_WIDTH - 40,
    height: IMAGE_MAX_HEIGHT,
    backgroundColor: '#F0F0F0',
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  labelBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: COLORS.overlay,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  labelText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
  },
  toggleRow: {
    flexDirection: 'row',
    marginTop: 12,
    backgroundColor: COLORS.border,
    borderRadius: 8,
    padding: 3,
  },
  toggleBtn: {
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 6,
  },
  toggleBtnActive: {
    backgroundColor: COLORS.primary,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  toggleTextActive: {
    color: '#FFF',
  },
  infoText: {
    marginTop: 8,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
