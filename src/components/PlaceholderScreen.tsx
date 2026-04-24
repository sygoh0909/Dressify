import { View, Text, StyleSheet } from 'react-native';
import { BottomNavigation } from './BottomNavigation';

interface Props {
  pageName: string;
  onNavigate: (page: string) => void;
}

const PAGE_LABELS: Record<string, string> = {
  wardrobe: 'Mix & Match',
  outfits: 'Outfit Recommendations',
  calendar: 'Calendar',
  profile: 'Profile',
  scan: 'Scan Item',
  'add-items': 'Add Items',
};

export function PlaceholderScreen({ pageName, onNavigate }: Props) {
  const label = PAGE_LABELS[pageName] || pageName;
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.emoji}>🚧</Text>
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.subtitle}>Coming soon — converting to React Native</Text>
      </View>
      <BottomNavigation currentPage={pageName} onNavigate={onNavigate} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff5f8' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emoji: { fontSize: 64 },
  title: { fontSize: 24, fontWeight: '700', color: '#5c474a' },
  subtitle: { fontSize: 14, color: '#9ca3af', textAlign: 'center', paddingHorizontal: 32 },
});
