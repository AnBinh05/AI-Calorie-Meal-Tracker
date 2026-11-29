import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { ImagePickerAsset } from 'expo-image-picker';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export const imageService = {
  async optimizeMealImage({ uri, width, height }: ImagePickerAsset): Promise<string> {
    const longestSide = Math.max(width, height);
    for (const [maxSide, compress] of [[1080, 0.8], [1080, 0.6], [720, 0.55], [480, 0.45]]) {
      const resize = width >= height ? { width: maxSide } : { height: maxSide };
      const result = await ImageManipulator.manipulateAsync(
        uri,
        longestSide > maxSide ? [{ resize }] : [],
        { compress, format: ImageManipulator.SaveFormat.JPEG },
      );
      const file = await FileSystem.getInfoAsync(result.uri);
      if (file.exists && file.size <= MAX_IMAGE_BYTES) {
        return result.uri;
      }
      await FileSystem.deleteAsync(result.uri, { idempotent: true });
    }
    throw new Error('Không thể nén ảnh xuống dưới 2 MB. Hãy chọn ảnh khác.');
  },
};
