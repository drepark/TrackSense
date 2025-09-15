import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  SafeAreaView,
  FlatList,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '../../FirebaseConfig';

const { width, height } = Dimensions.get('window');
const deviceId = 'device123';
const locationIQToken = 'pk.f583b2f2730bb8592f2beb3aba682597';

interface LocationEntry {
  latitude: string;
  longitude: string;
  timestamp: { seconds: number };
  locationName: string;
}

const LocationHistory = () => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [locations, setLocations] = useState<LocationEntry[]>([]);
  const [region, setRegion] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [cache, setCache] = useState<Record<string, LocationEntry[]>>({});
  const mapRef = useRef<MapView>(null);
  const [mapKey, setMapKey] = useState(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetchLocationsForDate(selectedDate);
  }, [selectedDate]);

  const fetchLocationsForDate = async (date: Date) => {
    const cacheKey = date.toDateString();
    if (cache[cacheKey]) {
      setLocations(cache[cacheKey]);
      updateMapRegion(cache[cacheKey]);
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setLoading(true);

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const locationRef = collection(db, `devices/${deviceId}/location`);
    const q = query(
      locationRef,
      where('timestamp', '>=', Timestamp.fromDate(startOfDay)),
      where('timestamp', '<=', Timestamp.fromDate(endOfDay))
    );

    const snapshot = await getDocs(q);
    const rawLocations = snapshot.docs.map((doc) => doc.data() as Omit<LocationEntry, 'locationName'>);
    const sorted = rawLocations.sort((a, b) => b.timestamp.seconds - a.timestamp.seconds);

    const enhanced: (LocationEntry | null)[] = await Promise.all(
      sorted.map(async (loc) => {
        let name = `${loc.latitude}, ${loc.longitude}`;
        try {
          const res = await fetch(
            `https://us1.locationiq.com/v1/reverse?key=${locationIQToken}&lat=${loc.latitude}&lon=${loc.longitude}&format=json`,
            { signal: controller.signal }
          );
          const data = await res.json();
          if (data && data.display_name) {
            name = data.display_name;
          }
        } catch (error: any) {
          if (error.name === 'AbortError') return null;
          console.error('Reverse geocode failed:', error.message || error);
        }

        return {
          latitude: loc.latitude,
          longitude: loc.longitude,
          timestamp: loc.timestamp,
          locationName: name,
        };
      })
    );

    const validLocations = enhanced.filter((entry): entry is LocationEntry => entry !== null);
    setLocations(validLocations);
    setCache((prev) => ({ ...prev, [cacheKey]: validLocations }));
    updateMapRegion(validLocations);
    setLoading(false);
  };

  const updateMapRegion = (validLocations: LocationEntry[]) => {
    setMapKey((prev) => prev + 1);
    if (validLocations.length > 0) {
      const endPoint = validLocations[0];
      setTimeout(() => {
        setRegion({
          latitude: parseFloat(endPoint.latitude),
          longitude: parseFloat(endPoint.longitude),
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        });
      }, 100);
    } else {
      setRegion(null);
    }
  };

  const centerMapOnLatest = () => {
    if (locations.length > 0 && mapRef.current) {
      const latest = locations[0];
      mapRef.current.animateToRegion({
        latitude: parseFloat(latest.latitude),
        longitude: parseFloat(latest.longitude),
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mapContainer}>
        <MapView ref={mapRef} style={styles.map} region={region} key={mapKey}>
          {locations.length > 0 && (
            <Marker
              coordinate={{
                latitude: parseFloat(locations[locations.length - 1].latitude),
                longitude: parseFloat(locations[locations.length - 1].longitude),
              }}
              pinColor="red"
            />
          )}
          {locations.length > 1 && (
            <Marker
              coordinate={{
                latitude: parseFloat(locations[0].latitude),
                longitude: parseFloat(locations[0].longitude),
              }}
              pinColor="orange"
            />
          )}
          {locations.length > 1 && (
            <Polyline
              coordinates={locations.map((loc) => ({
                latitude: parseFloat(loc.latitude),
                longitude: parseFloat(loc.longitude),
              }))}
              strokeColor="#f87171"
              strokeWidth={3}
            />
          )}
        </MapView>

        <Pressable onPress={centerMapOnLatest} style={styles.centerButton}>
          <Ionicons name="locate" size={20} color="white" />
        </Pressable>
      </View>

      <View style={styles.datePickerContainer}>
        <TouchableOpacity onPress={() => setShowPicker(true)} style={styles.dateButton}>
          <Text style={styles.dateText}>
            {selectedDate.toLocaleDateString(undefined, {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
        </TouchableOpacity>
        <DateTimePickerModal
          isVisible={showPicker}
          mode="date"
          date={selectedDate}
          onConfirm={(date) => {
            setSelectedDate(date);
            setShowPicker(false);
          }}
          onCancel={() => setShowPicker(false)}
          themeVariant="dark"
          customHeaderIOS={() => <View style={{ height: 40 }} />}
          pickerContainerStyleIOS={{
            justifyContent: 'center',
            alignItems: 'center',
          }}
          customConfirmButtonIOS={({ onPress }) => (
            <TouchableOpacity
              onPress={onPress}
              activeOpacity={0.8}
              style={{
                width: 390, // make whole button clickable
                paddingVertical: 12,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#0e0e0e',
                marginTop: 10,
              }}
            >
              <Text style={{ color: '#297fffff', fontSize: 18, fontWeight: '500' }}>
                Confirm
              </Text>
            </TouchableOpacity>
          )}
        />  
      </View>

      {loading ? (
        <Text style={styles.noData}>Loading...</Text>
      ) : (
        <FlatList
          data={locations}
          keyExtractor={(_, i) => i.toString()}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            locations.length > 0 ? <Text style={styles.listHeader}>Activity</Text> : null
          }
          ListEmptyComponent={<Text style={styles.noData}>No activity on this date.</Text>}
          renderItem={({ item, index }) => (
            <View style={styles.listItem}>
              {index === 0 && <Text style={styles.latestLabel}>Last Location</Text>}
              <Text style={styles.timeText}>
                {new Date(item.timestamp.seconds * 1000).toLocaleTimeString(undefined, {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })}
              </Text>
              <Text style={styles.locationText}>
                {item.locationName?.trim() !== ''
                  ? item.locationName
                  : `${item.latitude}, ${item.longitude}`}
              </Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

export default LocationHistory;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  datePickerContainer: {
    padding: 16,
    backgroundColor: '#1e293b',
  },
  dateButton: {
    padding: 10,
    backgroundColor: '#0095cf',
    borderRadius: 8,
    alignItems: 'center',
  },
  dateText: {
    color: '#f8fafc',
    fontSize: 16,
  },
  mapContainer: {
    width: width,
    height: height * 0.45,
  },
  map: {
    flex: 1,
  },
  centerButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    borderRadius: 30,
    zIndex: 10,
  },
  list: {
    padding: 16,
    paddingBottom: 80,
  },
  listHeader: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f1f5f9',
    marginBottom: 10,
    marginLeft: 4,
  },
  noData: {
    padding: 20,
    color: '#94a3b8',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  listItem: {
    marginBottom: 12,
    backgroundColor: '#1e293b',
    padding: 10,
    borderRadius: 8,
  },
  locationText: {
    color: '#f8fafc',
    fontSize: 15,
  },
  timeText: {
    color: '#94a3b8',
    fontSize: 13,
    marginBottom: 4,
  },
  latestLabel: {
    color: '#38bdf8',
    fontWeight: 'bold',
    marginBottom: 4,
    fontSize: 13,
  },
});
