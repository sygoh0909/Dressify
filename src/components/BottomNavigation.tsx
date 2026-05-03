import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Home, Shirt, Sparkles, Calendar, User } from 'lucide-react-native';

interface BottomNavigationProps {
  currentPage: string;
  onNavigate: (page: string) => void;
}

const NAV = [
  { id: 'home',     label: 'Home',       Icon: Home },
  { id: 'wardrobe', label: 'Mix & Match', Icon: Shirt },
  { id: 'outfits',  label: 'Outfits',    Icon: Sparkles },
  { id: 'calendar', label: 'Calendar',   Icon: Calendar },
  { id: 'profile',  label: 'Profile',    Icon: User },
];

export function BottomNavigation({ currentPage, onNavigate }: BottomNavigationProps) {
  return (
    <View style={s.bar}>
      {NAV.map(({ id, label, Icon }) => {
        const active = currentPage === id;
        return (
          <TouchableOpacity key={id} onPress={() => onNavigate(id)} style={s.item} activeOpacity={0.7}>
            {active && <View style={s.activeDot} />}
            <Icon size={24} color={active ? '#f8c0c8' : '#9ca3af'} strokeWidth={active ? 2.5 : 1.8} />
            <Text style={[s.label, active && s.labelActive]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    paddingTop: 10,
    // iOS: SafeAreaView already handles the home-indicator inset above us.
    // Android: add enough room to clear both gesture-nav bar and 3-button nav.
    paddingBottom: Platform.OS === 'ios' ? 4 : 16,
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 12,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 2, position: 'relative' },
  activeDot: {
    position: 'absolute', top: -10, width: 36, height: 3,
    borderRadius: 2, backgroundColor: '#f8c0c8',
  },
  label: { fontSize: 10, color: '#9ca3af', fontFamily: 'PlusJakartaSans_500Medium', textAlign: 'center' },
  labelActive: { color: '#f8c0c8', fontFamily: 'PlusJakartaSans_700Bold' },
});
