import React from 'react';
import { Platform } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/components/useColorScheme';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';

function TabBarIcon(props: {
  name: React.ComponentProps<typeof FontAwesome>['name'];
  color: string;
}) {
  return <FontAwesome size={24} style={{ marginBottom: -2 }} {...props} />;
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets(); // ⬅️ handle bottom safe area for iOS/Android

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#38bdf8',
        tabBarInactiveTintColor: '#94A3B8',
        headerShown: useClientOnlyValue(false, true),
        tabBarStyle: {
          backgroundColor: '#1E293B',
          borderTopWidth: 0,
          elevation: 10,
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingBottom:
            insets.bottom > 0
              ? insets.bottom
              : Platform.OS === 'android'
              ? 8
              : 20,
          paddingTop: 6,
          height: (Platform.OS === 'android' ? 64 : 70) + insets.bottom,
        },
        tabBarLabelStyle: {
          fontSize: 12,
        },
      }}
    >
      <Tabs.Screen
        name="map"
        options={{
          title: 'Live Location',
          tabBarIcon: ({ color }) => (
            <TabBarIcon name="location-arrow" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color }) => <TabBarIcon name="history" color={color} />,
        }}
      />
      <Tabs.Screen
        name="notify"
        options={{
          title: 'SOS Alerts',
          tabBarIcon: ({ color }) => <TabBarIcon name="bell" color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => <TabBarIcon name="cog" color={color} />,
        }}
      />
      <Tabs.Screen
        name="images"
        options={{
          title: 'Gallery',
          tabBarIcon: ({ color }) => <TabBarIcon name="image" color={color} />, // ✅ proper image icon
        }}
      />
    </Tabs>
  );
}
