import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  Image,
  Animated,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';

export default function SosMapScreen() {
  const { latitude, longitude, locationName } = useLocalSearchParams();
  const router = useRouter();

  const lat = parseFloat(latitude as string);
  const lon = parseFloat(longitude as string);
  const mapRef = useRef<MapView>(null);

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

  const handleCenterMap = () => {
    mapRef.current?.animateToRegion({
      latitude: lat || 0,
      longitude: lon || 0,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
  };

  return (
    <View style={styles.container}>
      {/* Back Button */}
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="arrow-back" size={24} color="white" />
      </Pressable>

      {/* Map View */}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: lat || 0,
          longitude: lon || 0,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
      >
        <Marker coordinate={{ latitude: lat || 0, longitude: lon || 0 }}>
          <View style={styles.markerContainer}>
            {pulseAnims.map((anim, index) => (
              <Animated.View
                key={index}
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
                      outputRange: [0.4, 0],
                    }),
                  },
                ]}
              />
            ))}
            <Image
              source={{
                uri: 'https://w7.pngwing.com/pngs/340/956/png-transparent-profile-user-icon-computer-icons-user-profile-head-ico-miscellaneous-black-desktop-wallpaper-thumbnail.png',
              }}
              style={styles.avatar}
            />
            <View style={styles.pin} />
          </View>
        </Marker>
      </MapView>

      {/* Center Button */}
      <Pressable onPress={handleCenterMap} style={styles.centerButton}>
        <Ionicons name="locate" size={22} color="white" />
      </Pressable>

      {/* Location Overlay */}
      <View style={styles.locationOverlay}>
        <Text style={styles.locationOverlayText}>{locationName}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  map: { flex: 1 },

  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 20 : 10, // ⬅️ reduced spacing
    left: 16,                             // ⬅️ slightly tucked in
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 8,
    borderRadius: 20,
  },

  centerButton: {
    position: 'absolute',
    bottom: 100,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    borderRadius: 30,
    zIndex: 10,
  },

  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatar: {
    width: 45,
    height: 45,
    borderRadius: 25,
    borderColor: 'white',
    padding: 5,
    borderWidth: 2,
    backgroundColor: 'white',
    marginBottom: 10,
  },

  pin: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'red',
    borderColor: 'white',
    borderWidth: 2,
  },

  pulseCircle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 80,
    height: 80,
    marginLeft: -40, // half of width
    marginTop: -13,  // half of height
    borderRadius: 40,
    backgroundColor: 'rgb(255, 50, 50)',
    zIndex: -1,
  },

  locationOverlay: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 10,
    borderRadius: 10,
  },

  locationOverlayText: {
    color: 'white',
    fontSize: 14,
    textAlign: 'center',
  },
});
