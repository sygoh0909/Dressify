import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

export async function rotateImageUri(uri: string, degrees: number): Promise<string> {
  if (degrees === 0) return uri;

  // If it's a data URI, write to a temp file first
  if (uri.startsWith('data:')) {
    const [header, b64] = uri.split(',');
    const ext = header.includes('png') ? 'png' : 'jpg';
    const tempUri = FileSystem.cacheDirectory + `temp_${Date.now()}.${ext}`;
    await FileSystem.writeAsStringAsync(tempUri, b64, { encoding: FileSystem.EncodingType.Base64 });
    uri = tempUri;
  }

  // If it's a remote URL, download first
  if (uri.startsWith('http')) {
    const localUri = FileSystem.cacheDirectory + `dl_${Date.now()}.png`;
    await FileSystem.downloadAsync(uri, localUri);
    uri = localUri;
  }

  const result = await manipulateAsync(
    uri,
    [{ rotate: degrees }],
    { format: SaveFormat.PNG }
  );
  return result.uri;
}
