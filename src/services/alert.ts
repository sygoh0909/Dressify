// src/services/alert.ts
import { Alert, Platform } from 'react-native';

type AlertButton = { text: string; style?: 'cancel' | 'destructive' | 'default'; onPress?: () => void };

export function crossAlert(title: string, message: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  if (!buttons || buttons.length === 0) {
    window.alert(`${title}\n\n${message}`);
    return;
  }

  const hasCancel = buttons.some(b => b.style === 'cancel');
  const actionBtn = buttons.find(b => b.style !== 'cancel');

  if (hasCancel && actionBtn) {
    if (window.confirm(`${title}\n\n${message}`)) {
      actionBtn.onPress?.();
    } else {
      buttons.find(b => b.style === 'cancel')?.onPress?.();
    }
  } else if (buttons.length === 1) {
    window.alert(`${title}\n\n${message}`);
    buttons[0].onPress?.();
  } else {
    if (window.confirm(`${title}\n\n${message}`)) {
      buttons[buttons.length - 1].onPress?.();
    }
  }
}
