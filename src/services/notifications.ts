import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

const NOTIF_ENABLED_KEY = 'dressify_notif_enabled';
const NOTIF_HOUR_KEY = 'dressify_notif_hour';
const NOTIF_MINUTE_KEY = 'dressify_notif_minute';
const NOTIF_IDS_KEY = 'dressify_notif_ids';

// setNotificationHandler is not supported in Expo Go (SDK 53+)
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

if (!isExpoGo) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function requestPermissions(): Promise<boolean> {
  if (isExpoGo) return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function getNotifEnabled(): Promise<boolean> {
  const val = await AsyncStorage.getItem(NOTIF_ENABLED_KEY);
  return val === 'true';
}

export async function setNotifEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
}

export async function getReminderTime(): Promise<{ hour: number; minute: number }> {
  const h = await AsyncStorage.getItem(NOTIF_HOUR_KEY);
  const m = await AsyncStorage.getItem(NOTIF_MINUTE_KEY);
  return { hour: h ? parseInt(h, 10) : 8, minute: m ? parseInt(m, 10) : 0 };
}

export async function setReminderTime(hour: number, minute: number): Promise<void> {
  await AsyncStorage.setItem(NOTIF_HOUR_KEY, String(hour));
  await AsyncStorage.setItem(NOTIF_MINUTE_KEY, String(minute));
}

async function getScheduledIds(): Promise<Record<string, string>> {
  const raw = await AsyncStorage.getItem(NOTIF_IDS_KEY);
  return raw ? JSON.parse(raw) : {};
}

async function saveScheduledIds(ids: Record<string, string>): Promise<void> {
  await AsyncStorage.setItem(NOTIF_IDS_KEY, JSON.stringify(ids));
}

export async function scheduleOutfitReminder(
  eventId: string,
  date: string,
  outfitName: string,
): Promise<void> {
  const enabled = await getNotifEnabled();
  if (!enabled) return;

  const { hour, minute } = await getReminderTime();
  const [y, mo, d] = date.split('-').map(Number);
  const triggerDate = new Date(y, mo - 1, d, hour, minute, 0);

  if (triggerDate.getTime() <= Date.now()) return;

  const notifId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Today's Outfit",
      body: `Time to wear: ${outfitName}`,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
    },
  });

  const ids = await getScheduledIds();
  ids[eventId] = notifId;
  await saveScheduledIds(ids);
}

export async function cancelOutfitReminder(eventId: string): Promise<void> {
  const ids = await getScheduledIds();
  const notifId = ids[eventId];
  if (notifId) {
    await Notifications.cancelScheduledNotificationAsync(notifId);
    delete ids[eventId];
    await saveScheduledIds(ids);
  }
}

export async function rescheduleAllReminders(
  plans: { id?: string; date: string; outfitName: string }[],
): Promise<void> {
  const enabled = await getNotifEnabled();
  if (!enabled) {
    await cancelAllReminders();
    return;
  }

  await Notifications.cancelAllScheduledNotificationsAsync();
  await saveScheduledIds({});

  const { hour, minute } = await getReminderTime();
  const now = Date.now();

  for (const plan of plans) {
    if (!plan.id) continue;
    const [y, mo, d] = plan.date.split('-').map(Number);
    const triggerDate = new Date(y, mo - 1, d, hour, minute, 0);
    if (triggerDate.getTime() <= now) continue;

    const notifId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Today's Outfit",
        body: `Time to wear: ${plan.outfitName}`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });

    const ids = await getScheduledIds();
    ids[plan.id] = notifId;
    await saveScheduledIds(ids);
  }
}

export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await saveScheduledIds({});
}

export async function setupAndroidChannel(): Promise<void> {
  if (isExpoGo || Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('outfit-reminders', {
    name: 'Outfit Reminders',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
  });
}
