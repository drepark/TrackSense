import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Dimensions,
  TouchableOpacity,
  Animated,
  Pressable,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  doc,
} from 'firebase/firestore';
import { db } from '../../FirebaseConfig';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');
const deviceId = 'device123';

const getLocationName = async (lat: number, lon: number): Promise<string> => {
  try {
    const url = `https://us1.locationiq.com/v1/reverse?key=pk.f583b2f2730bb8592f2beb3aba682597&lat=${lat}&lon=${lon}&format=json`;
    const res = await fetch(url);
    const data = await res.json();
    const shortName = data.display_name?.split(',').slice(0, 5).join(', ');
    return shortName || 'Unknown location';
  } catch (error) {
    console.error('getLocationName fetch error:', error);
    return 'Unknown location';
  }
};

const getBatteryColor = (level: number) => {
  if (level <= 20) return '#ef4444';
  if (level <= 50) return '#facc15';
  return '#22c55e';
};

const Sample = () => {
  const [latestLocation, setLatestLocation] = useState<any>(null);
  const [locationName, setLocationName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [battery, setBattery] = useState<number | null>(null);
  const [region, setRegion] = useState<any>(null);
  const [mapReady, setMapReady] = useState(false);
  const mapRef = useRef<MapView | null>(null);
  const [markerSelected, setMarkerSelected] = useState(false);

  const pulseAnims = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;

  useEffect(() => {
    const createPulse = (anim: Animated.Value, delay: number) => {
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 2100,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      ).start();
    };
    pulseAnims.forEach((anim, index) => createPulse(anim, index * 600));
  }, []);

  useEffect(() => {
    const deviceRef = doc(db, 'devices', deviceId);
    const unsubscribeBattery = onSnapshot(deviceRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.batteryPercentage !== undefined) {
          setBattery(data.batteryPercentage);
        }
      }
    });

    const locationRef = collection(db, `devices/${deviceId}/location`);
    const q = query(locationRef, orderBy('timestamp', 'desc'), limit(1));

    const unsubscribeLocation = onSnapshot(q, async (snapshot) => {
      if (!snapshot.empty) {
        const data = snapshot.docs[0].data();
        setLatestLocation(data);

        const lat = parseFloat(data.latitude);
        const lon = parseFloat(data.longitude);

        const newRegion = {
          latitude: lat,
          longitude: lon,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };

        setRegion(newRegion);
        if (mapReady) {
          mapRef.current?.animateToRegion(newRegion, 1000);
        }

        const name = await getLocationName(lat, lon);
        setLocationName(name);
      } else {
        setLatestLocation(null);
        setLocationName('');
      }

      setLoading(false);
    });

    return () => {
      unsubscribeBattery();
      unsubscribeLocation();
    };
  }, [mapReady]);

  const handleCenter = () => {
    if (mapRef.current && latestLocation) {
      const lat = parseFloat(latestLocation.latitude);
      const lon = parseFloat(latestLocation.longitude);
      const currentRegion = {
        latitude: lat,
        longitude: lon,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
      mapRef.current.animateToRegion(currentRegion, 1000);
    }
  };

  const getBatteryIcon = (
    level: number
  ): 'battery-dead' | 'battery-half' | 'battery-full' => {
    if (level <= 20) return 'battery-dead';
    if (level <= 50) return 'battery-half';
    return 'battery-full';
  };

  return (
    <SafeAreaView style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#EF4444" style={{ marginTop: 20 }} />
      ) : latestLocation ? (
        <View style={{ flex: 1 }}>
          <View style={styles.mapContainer}>
            <MapView
              ref={mapRef}
              style={styles.map}
              initialRegion={region}
              onMapReady={() => setMapReady(true)}
              mapType="standard"
              pitchEnabled={false}
              rotateEnabled={false}
              showsBuildings={false}
              showsIndoors={false}
            >
              <Marker
                coordinate={{
                  latitude: parseFloat(latestLocation.latitude),
                  longitude: parseFloat(latestLocation.longitude),
                }}
                onPress={() => setMarkerSelected(true)}
              >
                <View style={styles.markerWrapper}>
                  {pulseAnims.map((anim, i) => (
                    <Animated.View
                      key={i}
                      style={[
                        styles.pulseCircle,
                        {
                          transform: [
                            {
                              scale: anim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.8, 3],
                              }),
                            },
                          ],
                          opacity: anim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.5, 0],
                          }),
                        },
                      ]}
                    />
                  ))}
                  <View style={styles.batteryRow}>
                    <Text style={[styles.batteryText, { color: getBatteryColor(battery || 0) }]}>
                      {battery !== null ? `${battery}%` : 'N/A'}
                    </Text>
                    <Ionicons
                      name={getBatteryIcon(battery || 0)}
                      size={20}
                      color={getBatteryColor(battery || 0)}
                      style={{ marginLeft: 4 }}
                    />
                  </View>
                  <View style={styles.pinDot} />
                </View>
              </Marker>
            </MapView>
            <Pressable onPress={handleCenter} style={styles.centerButton}>
              <Ionicons name="locate" size={22} color="white" />
            </Pressable>
          </View>

          <View style={[styles.infoBox, { paddingBottom: 55 }]}>
            {markerSelected && (
              <>
                <TouchableOpacity
                  onPress={() => setMarkerSelected(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close-circle" size={24} color="#94a3b8" />
                </TouchableOpacity>

                <Text style={styles.label}>Current Location:</Text>
                <Text style={styles.value}>{locationName}</Text>

                <Text style={styles.label}>Last Updated:</Text>
                <Text style={styles.value}>
                  {new Date(latestLocation.timestamp?.seconds * 1000).toLocaleString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })}
                </Text>

                <Text style={styles.label}>Battery Level:</Text>
                <Text
                  style={[
                    styles.value,
                    { color: battery !== null ? getBatteryColor(battery) : '#f8fafc' },
                    { paddingBottom: 70 },
                  ]}
                >
                  {battery !== null
                    ? `${battery}%${battery <= 30 ? ' - Please charge the device' : ''}`
                    : 'No battery data'}
                </Text>
              </>
            )}
          </View>
        </View>
      ) : (
        <Text style={styles.noLocation}>No location data available.</Text>
      )}
    </SafeAreaView>
  );
};

export default Sample;


const styles = StyleSheet.create({
  centerButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    borderRadius: 30,
    zIndex: 10,
  },
  pulseCircle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 80,
    height: 80,
    marginLeft: -40, // half of width
    marginTop: -24,  // half of height
    borderRadius: 40,
    backgroundColor: 'rgb(255, 50, 50)',
    zIndex: -1,
  },
  closeButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 10,
  },
  markerWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  batteryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 4,
  },
  batteryText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  pinDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'red',
    borderWidth: 2,
    borderColor: '#fff',
  },
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    flex: 1,
    width: '100%',
  },
  iconButton: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: '#ffffff',
    padding: 8,
    borderRadius: 20,
    elevation: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBox: {
    backgroundColor: '#1e293b',
    borderTopWidth: 1,
    borderColor: '#334155',
    padding: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f1f5f9',
    marginBottom: 12,
    textAlign: 'left',
  },
  label: {
    fontSize: 14,
    color: '#94a3b8',
    marginBottom: 4,
    fontWeight: '500',
  },
  currentLoc: {
    fontSize: 14,
    color: '#38bdf8',
    marginBottom: 4,
    fontWeight: '500',
  },
  value: {
    fontSize: 16,
    color: '#f8fafc',
    marginBottom: 12,
  },
  noLocation: {
    flex: 1,
    textAlign: 'center',
    textAlignVertical: 'center',
    padding: 20,
    color: '#64748b',
    fontStyle: 'italic',
  },
});
