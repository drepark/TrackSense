import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Switch,
  SafeAreaView,
  Platform,
  useColorScheme,
  Appearance,
  Alert,  
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView, Keyboard, TouchableWithoutFeedback,
} from 'react-native';
import { getDoc, doc, updateDoc, Timestamp, onSnapshot } from 'firebase/firestore';
import { db } from '../../FirebaseConfig';
import { useFocusEffect } from '@react-navigation/native';
import { FontAwesome } from '@expo/vector-icons';

export default function SettingsScreen() {
  const theme = 'dark';
  const isDark = true;


  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [batteryPercentage, setBatteryPercentage] = useState('');
  const [deviceType, setDeviceType] = useState('');
  const [status, setStatus] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const [originalData, setOriginalData] = useState({
    userName: '',
    userEmail: '',
    userPhone: '',
    deviceName: '',
  });

  useFocusEffect(
    React.useCallback(() => {
      const docRef = doc(db, 'devices', 'device123');

      const unsubscribe = onSnapshot(docRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();

          setUsername(data.userName || '');
          setEmail(data.userEmail || '');
          setPhone(formatPhoneNumber(data.userPhone || ''));
          setDeviceName(data.deviceName || '');
          setDeviceId(data.deviceId || '');
          setBatteryPercentage(String(data.batteryPercentage ?? ''));
          setDeviceType(data.deviceType || '');
          setStatus(data.status || '');

          setCreatedAt(data.created_at?.toDate?.().toLocaleString?.() || '');
          setLastUpdated(data.last_updated?.toDate?.().toLocaleString?.() || '');

          setOriginalData({
            userName: data.userName || '',
            userEmail: data.userEmail || '',
            userPhone: data.userPhone || '',
            deviceName: data.deviceName || '',
          });
        }
      }, (error) => {
        Alert.alert('Error', 'Failed to subscribe to real-time updates.');
        console.error(error);
      });

      return () => unsubscribe();
    }, [])
  );

  const handleSave = () => {
  Alert.alert(
    'Confirm Save',
    'Are you sure you want to save changes?',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Save',
        style: 'default',
        onPress: async () => {
          try {
            const ref = doc(db, 'devices', 'device123');
            await updateDoc(ref, {
              userName: username,
              userEmail: email,
              userPhone: phone,
              deviceName: deviceName,
              last_updated: Timestamp.now(),
            });

            setLastUpdated(new Date().toLocaleString());
            setEditMode(false);
            setOriginalData({
              userName: username,
              userEmail: email,
              userPhone: phone,
              deviceName: deviceName,
            });

            Alert.alert('Success', 'Changes have been saved.');
          } catch (error) {
            console.error('Failed to save changes', error);
            Alert.alert('Error', 'Failed to save changes.');
          }
        }
      }
    ]
  );
};

  const handleCancel = () => {
    const hasChanges =
      username !== originalData.userName ||
      email !== originalData.userEmail ||
      phone !== originalData.userPhone ||
      deviceName !== originalData.deviceName;

    if (!hasChanges) {
      setEditMode(false);
      return;
    }

    Alert.alert('Discard changes?', 'Unsaved changes will be lost.', [
      { text: 'Keep Editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setUsername(originalData.userName);
          setEmail(originalData.userEmail);
          setPhone(formatPhoneNumber(originalData.userPhone));
          setDeviceName(originalData.deviceName);
          setEditMode(false);
        },
      },
    ]);
  };

  const getInputStyle = (fieldName: string) => ({
    backgroundColor: editMode
      ? focusedField === fieldName
        ? isDark ? '#334155' : '#dbeafe'
        : isDark ? '#263246' : '#f1f5f9'
      : isDark ? '#1e293b' : '#e2e8f0',
    color: isDark ? 'white' : 'black',
    borderColor: editMode && focusedField === fieldName ? '#38bdf8' : 'transparent',
    borderWidth: editMode && focusedField === fieldName ? 2 : 0,
    padding: 12,
    borderRadius: 10,
    fontSize: 16,
  });

  const formatPhoneNumber = (input: string) => {
  const digitsOnly = input.replace(/\D/g, '');
  if (digitsOnly.startsWith('09') && digitsOnly.length === 11) {
    return `+63 ${digitsOnly.slice(1, 4)}-${digitsOnly.slice(4, 7)}-${digitsOnly.slice(7)}`;
  }
  return input;
};


  return (
     <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0f172a' : '#f8fafc' }]}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0} // adjust offset as needed
          >
            <ScrollView
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
            >
            <View style={styles.headerRow}>
              <Text style={[styles.title, { color: isDark ? '#f8fafc' : '#1e293b' }]}>Device Profile</Text>
              {!editMode && (
                <TouchableOpacity onPress={() => setEditMode(true)}>
                  <FontAwesome name="edit" size={24} color={isDark ? '#38bdf8' : '#1e40af'} />
                </TouchableOpacity>
              )}
            </View>

            {/* Device Section */}
            {([
              ['Device Name', deviceName, setDeviceName, true],
              // ['Device ID', deviceId, () => {}, false],
              // ['Device Type', deviceType, () => {}, false],
              // ['Battery (%)', batteryPercentage + '%', () => {}, false],
              // ['Status', status, () => {}, false],
              // ['Created At', createdAt, () => {}, false],
              // ['Last Updated', lastUpdated, () => {}, false],
            ] as [string, string, React.Dispatch<React.SetStateAction<string>> | (() => void), boolean][]).map(
              ([label, value, setter, editable], index) => (
                <View style={styles.inputGroup} key={`device-${index}`}>
                  <Text style={[styles.label, { color: isDark ? '#f1f5f9' : '#334155' }]}>{label}</Text>
                  <TextInput
                    style={[styles.input, getInputStyle(label.toLowerCase())]}
                    value={value}
                    editable={editMode && editable}
                    onFocus={() => editable && setFocusedField(label.toLowerCase())}
                    onBlur={() => editable && setFocusedField(null)}
                    onChangeText={editable ? (setter as React.Dispatch<React.SetStateAction<string>>) : undefined}
                    placeholder={`Enter ${label.toLowerCase()}`}
                    placeholderTextColor={isDark ? '#94a3b8' : '#64748b'}
                    selectionColor="#38bdf8"
                  />
                  <Text style={[styles.metaText, { color: isDark ? '#94a3b8' : '#475569' }]}>
                    Device Battery Level: {batteryPercentage}%
                  </Text>
                </View>
                
              )
            )}

            <View style={[styles.headerRow, { marginTop: 30 }]}>
              <Text style={[styles.title, { color: isDark ? '#f8fafc' : '#1e293b' }]}>Guardian Details</Text>
            </View>

            {/* Guardian Section */}
            {([
              ['Username', username, setUsername],
              ['Email', email, setEmail],
              ['Phone Number', phone, setPhone],
            ] as [string, string, React.Dispatch<React.SetStateAction<string>>][]).map(
              ([label, value, setter], index) => (
                <View style={styles.inputGroup} key={`guardian-${index}`}>
                  <Text style={[styles.label, { color: isDark ? '#f1f5f9' : '#334155' }]}>{label}</Text>
                  {label === 'Phone Number' ? (
                      <TextInput
                        style={[styles.input, getInputStyle(label.toLowerCase())]}
                        value={value}
                        editable={editMode}
                        keyboardType="phone-pad"
                        onFocus={() => setFocusedField(label.toLowerCase())}
                        onBlur={() => setFocusedField(null)}
                        onChangeText={(text) => {
                          // Strip non-numeric characters
                          const raw = text.replace(/\D/g, '');

                          // Format if it starts with 09 and is 11 digits
                          if (raw.startsWith('09') && raw.length === 11) {
                            const formatted = `+63 ${raw.slice(1, 4)}-${raw.slice(4, 7)}-${raw.slice(7)}`;
                            setter(formatted);
                          } 
                          // Format if already +63 and 12 digits total
                          else if (raw.startsWith('639') && raw.length === 12) {
                            const formatted = `+63 ${raw.slice(2, 5)}-${raw.slice(5, 8)}-${raw.slice(8)}`;
                            setter(formatted);
                          } 
                          else {
                            // Default fallback
                            setter(text);
                          }
                        }}
                        placeholder="Enter phone number"
                        placeholderTextColor={isDark ? '#94a3b8' : '#64748b'}
                        selectionColor="#38bdf8"
                      />
                  ) : (
                      <TextInput
                        style={[styles.input, getInputStyle(label.toLowerCase())]}
                        value={value}
                        editable={editMode}
                        keyboardType="phone-pad"
                        onFocus={() => setFocusedField(label.toLowerCase())}
                        onBlur={() => setFocusedField(null)}
                        onChangeText={(text) => {
                          // Keep only digits
                          const raw = text.replace(/\D/g, '');

                          // Limit to 11 digits
                          const limited = raw.slice(0, 11);

                          // If starts with 09 and has 11 digits
                          if (limited.startsWith('09') && limited.length === 11) {
                            const formatted = `+63 ${limited.slice(1, 4)}-${limited.slice(4, 7)}-${limited.slice(7)}`;
                            setter(formatted);
                          } else {
                            // Update only the digits typed, without +63
                            setter(limited);
                          }
                        }}
                        placeholder="09171234567"
                        placeholderTextColor={isDark ? '#94a3b8' : '#64748b'}
                        selectionColor="#38bdf8"
                      />
                          )}
                        </View>
                      )
                    )}
                    {editMode && (
                      <View style={styles.buttonRow}>
                        <TouchableOpacity onPress={handleCancel} style={[styles.button, styles.cancelButton]}>
                          <Text style={styles.cancelText}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={handleSave} style={[styles.button, styles.saveButton]}>
                          <Text style={styles.saveTextBtn}>Save</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </ScrollView>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </SafeAreaView>
          );
        }

const styles = StyleSheet.create({
  iconButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveText: {
    fontSize: 16,
    fontWeight: '600',
  },
  saveTextBtn: {
    color: '#fff',
    fontWeight: '600',
  },
  cancelText: {
    color: '#b91c1c',
    fontWeight: '600',
  },
  container: {
    flex: 1,
    paddingTop: Platform.OS === 'ios' ? 48 : 24,
  },
  scroll: {
    padding: 24,
    paddingBottom: 80,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
  },
  inputGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 14,
    marginBottom: 6,
  },
  input: {
    padding: 12,
    borderRadius: 10,
    fontSize: 16,
  },
  metaInfo: {
    marginTop: 12,
  },
  metaText: {
    fontSize: 15,
    marginBottom: 4,
    marginTop: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 30,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    marginHorizontal: 6,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: 'transparent',
  },
  saveButton: {
    backgroundColor: '#33a9dd',
  },
});
