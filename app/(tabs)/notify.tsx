import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Pressable,
  Platform,
} from 'react-native';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  getDocs,
  getDoc,
  doc,
} from 'firebase/firestore';
import { db } from '../../FirebaseConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MapView, { Marker } from 'react-native-maps';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';

const router = useRouter();

type SosEntry = {
  id: string;
  timestamp: Date;
  locationName?: string;
  latitude?: number;
  longitude?: number;
};

const locationCache = new Map<string, string>();
const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

const getLocationName = async (lat: number, lon: number): Promise<string> => {
  const key = `${lat},${lon}`;
  if (locationCache.has(key)) return locationCache.get(key)!;

  await delay(500);
  try {
    const response = await fetch(
      `https://us1.locationiq.com/v1/reverse.php?key=pk.f583b2f2730bb8592f2beb3aba682597&lat=${lat}&lon=${lon}&format=json`
    );
    if (!response.ok) return 'Unknown location';
    const data = await response.json();
    const name = data.display_name || 'Unknown location';
    locationCache.set(key, name);
    return name;
  } catch {
    return 'Unknown location';
  }
};

export default function NotifyScreen() {
  const [sosNotifications, setSosNotifications] = useState<SosEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSos, setSelectedSos] = useState<SosEntry | null>(null);
  const [sortDescending, setSortDescending] = useState(true);
  const [deviceName, setDeviceName] = useState('Unknown Device');
  const [viewedSosIds, setViewedSosIds] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(6);

  const visibleData = sosNotifications.slice(0, visibleCount);

  // Load viewed SOS IDs
  useEffect(() => {
    const loadViewedIds = async () => {
      const stored = await AsyncStorage.getItem('viewedSOSIds');
      if (stored) setViewedSosIds(JSON.parse(stored));
    };
    loadViewedIds();
  }, []);

  // Fetch device name
  useEffect(() => {
    const fetchDeviceName = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'devices', 'device123'));
        const data = docSnap.data();
        if (data?.name) setDeviceName(data.name);
      } catch (error) {
        console.error('Failed to fetch device name:', error);
      }
    };
    fetchDeviceName();
  }, []);

  // Listen to SOS alerts from Firestore
  useEffect(() => {
    const sosQuery = query(
      collection(db, 'devices', 'device123', 'sos'),
      orderBy('timestamp', 'desc')
    );

    let isInitialLoad = true;

    const unsubscribe = onSnapshot(sosQuery, async snapshot => {
      const notifiedJson = await AsyncStorage.getItem('notifiedSOSIds');
      const notifiedIds: string[] = notifiedJson ? JSON.parse(notifiedJson) : [];
      const newAlerts: SosEntry[] = [];

      for (const change of snapshot.docChanges()) {
        if (change.type !== 'added') continue;

        const data = change.doc.data();
        const lat = data.latitude;
        const lon = data.longitude;
        const timestamp = data.timestamp instanceof Timestamp ? data.timestamp.toDate() : new Date();

        let locationName: string | undefined = undefined;
        if (lat && lon) {
          const duplicate = sosNotifications.find(
            n => n.latitude === lat && n.longitude === lon && n.locationName
          );
          locationName = duplicate ? duplicate.locationName : await getLocationName(lat, lon);
        }

        const alert: SosEntry = { id: change.doc.id, timestamp, locationName, latitude: lat, longitude: lon };
        newAlerts.push(alert);

        if (!isInitialLoad && !notifiedIds.includes(alert.id)) {
          const shortLocation = (alert.locationName || '').split(',').slice(0, 3).join(', ');

          // Speak alert
          Speech.speak(`Emergency alert! A Device sent a distress signal near ${shortLocation}. Immediate assistance required.`);

          // Optional in-app alert
          Alert.alert('SOS Alert', `Emergency at ${shortLocation}`);

          notifiedIds.push(alert.id);
          await AsyncStorage.setItem('notifiedSOSIds', JSON.stringify(notifiedIds));
        }
      }

      if (newAlerts.length) {
        setSosNotifications(prev => {
          const existingIds = new Set(prev.map(e => e.id));
          const filteredNew = newAlerts.filter(a => !existingIds.has(a.id));
          const updated = [...filteredNew, ...prev];
          updated.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
          return updated;
        });
      }

      isInitialLoad = false;
      setLoading(false);
    }, error => {
      console.error('Firestore listener error:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Manual refresh
  const refreshData = async () => {
    setLoading(true);
    try {
      const snapshot = await getDocs(
        query(collection(db, 'devices', 'device123', 'sos'), orderBy('timestamp', 'desc'))
      );

      const alerts: SosEntry[] = await Promise.all(snapshot.docs.map(async docSnap => {
        const data = docSnap.data();
        const lat = data.latitude;
        const lon = data.longitude;
        const timestamp = data.timestamp instanceof Timestamp ? data.timestamp.toDate() : new Date();
        const key = `${lat},${lon}`;
        let locationName = locationCache.get(key);
        if (!locationName && lat && lon) {
          locationName = await getLocationName(lat, lon);
          locationCache.set(key, locationName);
        }
        return { id: docSnap.id, timestamp, latitude: lat, longitude: lon, locationName: locationName ?? 'Unknown location' };
      }));

      alerts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      setSosNotifications(alerts);
    } catch {
      Alert.alert('Refresh failed', 'Could not fetch SOS alerts.');
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (rawTimestamp: any) => {
    const date = rawTimestamp instanceof Date ? rawTimestamp : new Date(rawTimestamp?.seconds * 1000);
    const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    const day = date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
    return `${time} • ${day}`;
  };

  useEffect(() => setVisibleCount(5), [sosNotifications]);

  return (
    <SafeAreaView style={styles.container}>
      {selectedSos ? (
        <View style={styles.fullScreenMapContainer}>
          <Pressable onPress={() => setSelectedSos(null)} style={styles.backButton}>
            <Text style={styles.backButtonText}>← Back</Text>
          </Pressable>
          <MapView style={styles.fullScreenMap} initialRegion={{
            latitude: selectedSos.latitude || 0,
            longitude: selectedSos.longitude || 0,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          }}>
            <Marker coordinate={{ latitude: selectedSos.latitude || 0, longitude: selectedSos.longitude || 0 }}
              title="SOS" description={selectedSos.locationName} />
          </MapView>
          <View style={styles.locationOverlay}>
            <Text style={styles.locationOverlayText}>{selectedSos.locationName}</Text>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={{ gap: 8, margin: 30 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Pressable onPress={() => {
                setSortDescending(prev => !prev);
                setSosNotifications(prev => [...prev].sort((a, b) =>
                  sortDescending ? a.timestamp.getTime() - b.timestamp.getTime() : b.timestamp.getTime() - a.timestamp.getTime()
                ));
              }}>
                <Text style={{ fontSize: 16, color: '#ef4444', fontWeight: '600' }}>
                  ⇅ Sort: {sortDescending ? 'Newest' : 'Oldest'}
                </Text>
              </Pressable>
              <Pressable onPress={refreshData} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ fontSize: 20, color: '#ef4444', marginRight: 4 }}>⟳</Text>
                <Text style={{ fontSize: 16, color: '#ef4444', fontWeight: '600' }}>Refresh</Text>
              </Pressable>
            </View>
            <Text style={{ color: 'gray', fontWeight: 'bold', fontSize: 16 }}>
              Unread: {sosNotifications.filter(n => !viewedSosIds.includes(n.id)).length}
            </Text>
          </View>

          {loading ? <ActivityIndicator size="large" color="#ef4444" style={{ marginTop: 40 }} /> :
            sosNotifications.length === 0 ? <Text style={styles.emptyMessage}>No SOS alerts.</Text> :
              <FlatList
                data={visibleData}
                keyExtractor={item => item.id}
                renderItem={({ item }) => {
                  const isUnviewed = !viewedSosIds.includes(item.id);
                  return (
                    <View style={[styles.card, isUnviewed && { backgroundColor: '#334155' }]}>
                      <Pressable onPress={() => {
                        const updated = Array.from(new Set([...viewedSosIds, item.id]));
                        setViewedSosIds(updated);
                        AsyncStorage.setItem('viewedSOSIds', JSON.stringify(updated));
                        router.push({
                          pathname: '/SosMap',
                          params: { latitude: item.latitude?.toString(), longitude: item.longitude?.toString(), locationName: item.locationName ?? '' },
                        });
                      }}>
                        {isUnviewed && <Text style={{ color: '#ef4444', fontWeight: 'bold', marginBottom: 8 }}>🆕 New SOS Alert</Text>}
                        <Text style={styles.alertTitle}>SOS - Blind needs help!</Text>
                        {item.locationName && <Text style={styles.location}>📍 {item.locationName}</Text>}
                        <Text style={styles.timestamp}>{formatTimestamp(item.timestamp)}</Text>
                      </Pressable>
                    </View>
                  );
                }}
                contentContainerStyle={{ paddingBottom: 70, paddingHorizontal: 25 }}
                ListFooterComponent={
                  sosNotifications.length > visibleCount ? (
                    <View style={{ marginTop: 10, marginBottom: 40, alignItems: 'center' }}>
                      <Pressable
                        onPress={() => setVisibleCount(prev => prev + 6)}
                        style={{
                          borderWidth: 1.5,
                          borderColor: 'white',
                          paddingHorizontal: 30,
                          paddingVertical: 12,
                          borderRadius: 30,
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 160,
                          alignSelf: 'center',
                          marginVertical: 10,
                          backgroundColor: 'transparent',
                        }}
                      >
                        <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>
                          See More
                        </Text>
                      </Pressable>
                    </View>
                  ) : null
                }
              />
          }
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fullScreenMapContainer: { flex: 1, backgroundColor: '#0f172a' },
  fullScreenMap: { flex: 1 },
  backButton: { position: 'absolute', top: Platform.OS === 'ios' ? 50 : 20, left: 20, zIndex: 10, backgroundColor: 'rgba(0,0,0,0.6)', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  backButtonText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  locationOverlay: { position: 'absolute', bottom: 20, left: 20, right: 20, backgroundColor: 'rgba(0,0,0,0.5)', padding: 10, borderRadius: 10 },
  locationOverlayText: { color: 'white', fontSize: 14, textAlign: 'center' },
  container: { flex: 1, backgroundColor: '#0f172a', paddingTop: Platform.OS === 'ios' ? 48 : 16 },
  card: { backgroundColor: '#1e293b', padding: 16, borderRadius: 14, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 5 },
  alertTitle: { fontSize: 17, fontWeight: 'bold', color: 'white', marginBottom: 6 },
  location: { fontSize: 14, color: '#94a3b8', marginBottom: 4 },
  timestamp: { fontSize: 13, color: '#64748b' },
  emptyMessage: { textAlign: 'center', marginTop: 50, color: '#64748b', fontSize: 16, fontStyle: 'italic' },
});
