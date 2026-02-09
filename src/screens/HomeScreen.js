import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  Alert,
  Dimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const THUMB_SIZE = (SCREEN_WIDTH - 60) / 3;

export default function HomeScreen({ navigation }) {
  const [selectedImages, setSelectedImages] = useState([]);

  const pickImages = useCallback(async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission Required',
          'Please grant photo library access to select images.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 1,
        orderedSelection: true,
      });

      if (!result.canceled && result.assets?.length > 0) {
        const newImages = result.assets.map((asset, index) => ({
          id: `img_${Date.now()}_${index}`,
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
          fileName: asset.fileName || `image_${index}.jpg`,
        }));

        setSelectedImages((prev) => [...prev, ...newImages]);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick images: ' + error.message);
    }
  }, []);

  const removeImage = useCallback((id) => {
    setSelectedImages((prev) => prev.filter((img) => img.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    Alert.alert('Clear All', 'Remove all selected images?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => setSelectedImages([]) },
    ]);
  }, []);

  const startProcessing = useCallback(() => {
    if (selectedImages.length === 0) {
      Alert.alert('No Images', 'Please select at least one image to crop.');
      return;
    }
    navigation.navigate('Processing', { images: selectedImages });
  }, [selectedImages, navigation]);

  const renderImage = useCallback(({ item }) => (
    <View style={styles.thumbContainer}>
      <Image source={{ uri: item.uri }} style={styles.thumb} />
      <TouchableOpacity
        style={styles.removeBtn}
        onPress={() => removeImage(item.id)}
      >
        <Text style={styles.removeBtnText}>X</Text>
      </TouchableOpacity>
      <Text style={styles.thumbDimensions} numberOfLines={1}>
        {item.width} x {item.height}
      </Text>
    </View>
  ), [removeImage]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>AutoCrop</Text>
        <Text style={styles.subtitle}>
          Select images to auto-crop subjects from white backgrounds
        </Text>
      </View>

      <TouchableOpacity style={styles.pickBtn} onPress={pickImages}>
        <Text style={styles.pickBtnText}>+ Select Images</Text>
      </TouchableOpacity>

      {selectedImages.length > 0 && (
        <View style={styles.countRow}>
          <Text style={styles.countText}>
            {selectedImages.length} image{selectedImages.length !== 1 ? 's' : ''} selected
          </Text>
          <TouchableOpacity onPress={clearAll}>
            <Text style={styles.clearText}>Clear All</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={selectedImages}
        renderItem={renderImage}
        keyExtractor={(item) => item.id}
        numColumns={3}
        contentContainerStyle={styles.grid}
        style={styles.list}
      />

      {selectedImages.length > 0 && (
        <TouchableOpacity style={styles.processBtn} onPress={startProcessing}>
          <Text style={styles.processBtnText}>
            Auto-Crop {selectedImages.length} Image{selectedImages.length !== 1 ? 's' : ''}
          </Text>
        </TouchableOpacity>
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
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  pickBtn: {
    marginHorizontal: 20,
    marginVertical: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 24,
    alignItems: 'center',
  },
  pickBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
  },
  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  countText: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  clearText: {
    fontSize: 14,
    color: COLORS.danger,
    fontWeight: '500',
  },
  list: {
    flex: 1,
  },
  grid: {
    paddingHorizontal: 15,
  },
  thumbContainer: {
    margin: 5,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    resizeMode: 'cover',
  },
  removeBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: COLORS.danger,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  thumbDimensions: {
    fontSize: 10,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingVertical: 3,
  },
  processBtn: {
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  processBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
