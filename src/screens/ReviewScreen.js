import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  FlatList,
  Dimensions,
} from 'react-native';
import * as MediaLibrary from 'expo-media-library';
import ComparisonView from '../components/ComparisonView';
import BackupManager from '../services/backupManager';
import { COLORS } from '../constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/**
 * ReviewScreen: Swipe through cropped images, approve or reject each.
 * - Approved: saves cropped version to camera roll, deletes backup
 * - Rejected: restores original from backup, discards crop
 * - "Approve All" for quick bulk approval
 */
export default function ReviewScreen({ route, navigation }) {
  const { results: initialResults, errors } = route.params;
  const [results, setResults] = useState(
    initialResults.map((r) => ({ ...r, status: 'pending' }))
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef(null);

  const current = results[currentIndex];
  const pendingCount = results.filter((r) => r.status === 'pending').length;
  const approvedCount = results.filter((r) => r.status === 'approved').length;
  const rejectedCount = results.filter((r) => r.status === 'rejected').length;

  const requestPermissions = useCallback(async () => {
    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please grant photo library write access to save cropped images.'
      );
      return false;
    }
    return true;
  }, []);

  const approveImage = useCallback(async (index) => {
    const item = results[index];
    if (item.status !== 'pending') return;

    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      // Save cropped image to camera roll
      await MediaLibrary.saveToLibraryAsync(item.croppedUri);

      // Delete backup since user approved
      await BackupManager.deleteBackup(item.id);

      setResults((prev) => {
        const updated = [...prev];
        updated[index] = { ...updated[index], status: 'approved' };
        return updated;
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to save image: ' + error.message);
    }
  }, [results, requestPermissions]);

  const rejectImage = useCallback(async (index) => {
    const item = results[index];
    if (item.status !== 'pending') return;

    // Backup is kept - original is preserved
    setResults((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], status: 'rejected' };
      return updated;
    });
  }, [results]);

  const approveAll = useCallback(async () => {
    Alert.alert(
      'Approve All',
      `Save all ${pendingCount} pending cropped images to your photo library?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve All',
          onPress: async () => {
            const hasPermission = await requestPermissions();
            if (!hasPermission) return;

            for (let i = 0; i < results.length; i++) {
              if (results[i].status === 'pending') {
                try {
                  await MediaLibrary.saveToLibraryAsync(results[i].croppedUri);
                  await BackupManager.deleteBackup(results[i].id);
                } catch (e) {
                  // Continue with next image
                }
              }
            }

            setResults((prev) =>
              prev.map((r) =>
                r.status === 'pending' ? { ...r, status: 'approved' } : r
              )
            );

            Alert.alert('Done', 'All images have been saved to your photo library.');
          },
        },
      ]
    );
  }, [pendingCount, results, requestPermissions]);

  const goToNext = useCallback(() => {
    if (currentIndex < results.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      flatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    }
  }, [currentIndex, results.length]);

  const goToPrev = useCallback(() => {
    if (currentIndex > 0) {
      const prevIndex = currentIndex - 1;
      setCurrentIndex(prevIndex);
      flatListRef.current?.scrollToIndex({ index: prevIndex, animated: true });
    }
  }, [currentIndex]);

  const finishReview = useCallback(() => {
    if (pendingCount > 0) {
      Alert.alert(
        'Pending Images',
        `You have ${pendingCount} unreviewed image${pendingCount !== 1 ? 's' : ''}. Their originals will be kept as backups.`,
        [
          { text: 'Continue Reviewing', style: 'cancel' },
          {
            text: 'Finish Anyway',
            onPress: () => navigation.popToTop(),
          },
        ]
      );
    } else {
      navigation.popToTop();
    }
  }, [pendingCount, navigation]);

  const renderItem = useCallback(({ item, index }) => (
    <View style={styles.slide}>
      <ComparisonView
        originalUri={item.uri}
        croppedUri={item.croppedUri}
        cropBounds={item.cropBounds}
      />
    </View>
  ), []);

  const onScrollEnd = useCallback((e) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (index >= 0 && index < results.length) {
      setCurrentIndex(index);
    }
  }, [results.length]);

  const statusColor = current?.status === 'approved'
    ? COLORS.success
    : current?.status === 'rejected'
      ? COLORS.danger
      : COLORS.textSecondary;

  const statusLabel = current?.status === 'approved'
    ? 'Approved'
    : current?.status === 'rejected'
      ? 'Rejected'
      : 'Pending Review';

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Review Crops</Text>
          <Text style={styles.counter}>
            {currentIndex + 1} of {results.length}
          </Text>
        </View>
        <View style={styles.statsRow}>
          <Text style={[styles.stat, { color: COLORS.success }]}>
            {approvedCount} saved
          </Text>
          <Text style={[styles.stat, { color: COLORS.danger }]}>
            {rejectedCount} rejected
          </Text>
          <Text style={[styles.stat, { color: COLORS.textSecondary }]}>
            {pendingCount} pending
          </Text>
        </View>
      </View>

      {/* Image carousel */}
      <FlatList
        ref={flatListRef}
        data={results}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        style={styles.carousel}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
      />

      {/* Status badge */}
      <View style={styles.statusRow}>
        <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
          <Text style={styles.statusBadgeText}>{statusLabel}</Text>
        </View>
        {current?.fileName && (
          <Text style={styles.fileName} numberOfLines={1}>
            {current.fileName}
          </Text>
        )}
      </View>

      {/* Action buttons */}
      <View style={styles.actions}>
        {current?.status === 'pending' ? (
          <>
            <TouchableOpacity
              style={[styles.actionBtn, styles.rejectBtn]}
              onPress={() => rejectImage(currentIndex)}
            >
              <Text style={styles.rejectBtnText}>Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.approveBtn]}
              onPress={() => approveImage(currentIndex)}
            >
              <Text style={styles.approveBtnText}>Approve & Save</Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.navRow}>
            <TouchableOpacity
              style={[styles.navBtn, currentIndex === 0 && styles.navBtnDisabled]}
              onPress={goToPrev}
              disabled={currentIndex === 0}
            >
              <Text style={styles.navBtnText}>Previous</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.navBtn, currentIndex === results.length - 1 && styles.navBtnDisabled]}
              onPress={goToNext}
              disabled={currentIndex === results.length - 1}
            >
              <Text style={styles.navBtnText}>Next</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        {pendingCount > 1 && (
          <TouchableOpacity style={styles.approveAllBtn} onPress={approveAll}>
            <Text style={styles.approveAllText}>Approve All ({pendingCount})</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.finishBtn} onPress={finishReview}>
          <Text style={styles.finishBtnText}>Finish</Text>
        </TouchableOpacity>
      </View>

      {/* Error summary */}
      {errors?.length > 0 && (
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
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  counter: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statsRow: {
    alignItems: 'flex-end',
  },
  stat: {
    fontSize: 12,
    fontWeight: '500',
  },
  carousel: {
    flex: 1,
  },
  slide: {
    width: SCREEN_WIDTH,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  fileName: {
    flex: 1,
    marginLeft: 10,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  rejectBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.danger,
    marginRight: 6,
  },
  approveBtn: {
    backgroundColor: COLORS.success,
    marginLeft: 6,
  },
  rejectBtnText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  approveBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  navBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  navBtnDisabled: {
    opacity: 0.4,
  },
  navBtnText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  bottomBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 4,
    gap: 10,
  },
  approveAllBtn: {
    flex: 1,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    alignItems: 'center',
  },
  approveAllText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  finishBtn: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  finishBtnText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  errorBanner: {
    backgroundColor: COLORS.danger,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  errorText: {
    color: '#FFF',
    fontSize: 12,
    textAlign: 'center',
  },
});
