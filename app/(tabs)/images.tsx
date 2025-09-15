import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  FlatList,
  Modal,
  Animated,
  Easing,
} from "react-native";
import DateTimePickerModal from "react-native-modal-datetime-picker";
import { ChevronLeft, Info } from "lucide-react-native";
import {
  collection,
  query,
  where,
  Timestamp,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../../FirebaseConfig";

type ImageData = {
  id: number;
  src: any;
  date: string; // formatted YYYY-MM-DD
  timestamp: Date; // full Date object from Firestore
  description?: string; // content from Firestore
};

const deviceId = "device123";

const ImageGalleryScreen = () => {
  const [images, setImages] = useState<ImageData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>("All");
  const [isDatePickerVisible, setDatePickerVisibility] = useState(false);

  // For image preview modal
  const [selectedImage, setSelectedImage] = useState<ImageData | null>(null);
  const [showDescription, setShowDescription] = useState(false);

  const screenWidth = Dimensions.get("window").width;
  const numColumns = 4;
  const spacing = 2;
  const imageSize = (screenWidth - spacing * (numColumns + 1)) / numColumns;

  // Slide animation for description drawer
  const slideAnim = useRef(new Animated.Value(300)).current;

  useEffect(() => {
    if (showDescription) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: 300,
        duration: 250,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }).start();
    }
  }, [showDescription]);

  useEffect(() => {
  let unsubscribe: (() => void) | null = null;

  const fetchImagesForDate = (date: string | "All") => {
    setLoading(true);

    const historyRef = collection(db, `devices/${deviceId}/history`);
    let q;

    if (date !== "All") {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);

      q = query(
        historyRef,
        where("timestamp", ">=", Timestamp.fromDate(startOfDay)),
        where("timestamp", "<=", Timestamp.fromDate(endOfDay))
      );
    } else {
      q = query(historyRef);
    }

    unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedImages: ImageData[] = snapshot.docs
        .map((doc, index) => {
          const data = doc.data();

          // ✅ Only process image docs
          if (data.type !== "image" || !data.metadata?.url) return null;

          const ts = data.timestamp?.seconds
            ? new Date(data.timestamp.seconds * 1000)
            : new Date();

          return {
            id: index + 1,
            src: { uri: data.metadata.url }, // 👈 now correct
            date: ts.toISOString().split("T")[0],
            timestamp: ts,
            description: data.content || "", // 👈 use content as description
          };
        })
        .filter(Boolean) as ImageData[];

      // sort newest first
      const sortedImages = fetchedImages.sort(
        (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
      );

      setImages(sortedImages);
      setLoading(false);

      console.log(
        `📸 Realtime update → ${fetchedImages.length} image docs fetched for: ${date}`
      );
    });
  };

  fetchImagesForDate(selectedDate);

  return () => {
    if (unsubscribe) unsubscribe();
  };
}, [selectedDate]);



  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#0f172a",
        }}
      >
        <ActivityIndicator size="large" color="red" />
        <Text style={{ marginTop: 8, color: "#fff" }}>Loading images...</Text>
      </View>
    );
  }

  // Handle date picker
  const handleConfirm = (date: Date) => {
    const localDate = new Date(date);
    const year = localDate.getFullYear();
    const month = String(localDate.getMonth() + 1).padStart(2, "0");
    const day = String(localDate.getDate()).padStart(2, "0");
    const formattedDate = `${year}-${month}-${day}`;

    setSelectedDate(formattedDate);
    setDatePickerVisibility(false);
  };

  const formatDateTime = (date: Date) => {
    const formattedDate = date.toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    const formattedTime = date.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });

    return { formattedDate, formattedTime };
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#0f172a", marginBottom: 105 }}>
      {/* Date Picker Buttons */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "flex-start",
          padding: 12,
          backgroundColor: "#0f172a",
        }}
      >
        {/* All Button */}
        <TouchableOpacity
          onPress={() => setSelectedDate("All")}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 16,
            marginRight: 8,
            borderRadius: 10,
            backgroundColor: selectedDate === "All" ? "#0095cf" : "#f2f2f7",
          }}
        >
          <Text
            style={{
              color: selectedDate === "All" ? "#fff" : "#333",
              fontSize: 14,
              fontWeight: "600",
            }}
          >
            All
          </Text>
        </TouchableOpacity>

        {/* Calendar Button */}
        <TouchableOpacity
          onPress={() => setDatePickerVisibility(true)}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 16,
            borderRadius: 10,
            backgroundColor: selectedDate !== "All" ? "#0095cf" : "#f2f2f7",
          }}
        >
          <Text
            style={{
              color: selectedDate !== "All" ? "#fff" : "#333",
              fontSize: 14,
              fontWeight: "600",
            }}
          >
            {selectedDate !== "All" ? selectedDate : "Pick a Date"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Calendar Modal */}
      <DateTimePickerModal
        isVisible={isDatePickerVisible}
        mode="date"
        onConfirm={handleConfirm}
        onCancel={() => setDatePickerVisibility(false)}
        confirmTextIOS="Confirm"
        pickerContainerStyleIOS={{
          justifyContent: "center",
          alignItems: "center",
        }}
        customConfirmButtonIOS={({ onPress }) => (
          <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.8}
            style={{
              width: 390,
              paddingVertical: 12,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#0e0e0e",
              marginTop: 10,
            }}
          >
            <Text
              style={{ color: "#297fffff", fontSize: 19, fontWeight: "400" }}
            >
              Confirm
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* Grid Gallery */}
      <FlatList
        data={images}
        keyExtractor={(item) => item.id.toString()}
        numColumns={numColumns}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => setSelectedImage(item)}
            style={{
              width: imageSize,
              height: imageSize,
              margin: spacing,
              backgroundColor: "#ddd",
            }}
          >
            <Image
              source={item.src}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
          </TouchableOpacity>
        )}
        ListEmptyComponent={() => (
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
              marginTop: 50,
            }}
          >
            <Text style={{ color: "#888", fontSize: 16, textAlign: "center" }}>
              No images captured on this date
            </Text>
          </View>
        )}
      />

      {/* Image Preview Modal */}
      <Modal
        visible={!!selectedImage}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedImage(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.95)",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {/* Close button */}
          <TouchableOpacity
            onPress={() => setSelectedImage(null)}
            style={{ position: "absolute", top: 50, left: 20 }}
          >
            <ChevronLeft size={30} color="#0095cf" />
          </TouchableOpacity>

          {selectedImage && (
            <>
              {/* Date & Time at Top */}
              <View
                style={{ position: "absolute", top: 50, alignItems: "center" }}
              >
                <Text style={{ color: "#fff", fontSize: 14, fontWeight: "600" }}>
                  {formatDateTime(selectedImage.timestamp).formattedDate}
                </Text>
                <Text style={{ color: "#ccc", fontSize: 12, marginTop: 2 }}>
                  {formatDateTime(selectedImage.timestamp).formattedTime}
                </Text>
              </View>

              {/* Image */}
              <Image
                source={selectedImage.src}
                style={{
                  width: screenWidth * 1.5,
                  height: screenWidth * 1.5,
                  borderRadius: 12,
                }}
                resizeMode="contain"
              />

              {/* Floating Info Button */}
              <TouchableOpacity
                onPress={() => setShowDescription(true)}
                style={{
                  position: "absolute",
                  bottom: 60,
                  right: 30,
                  backgroundColor: "#0095cf",
                  padding: 5,
                  borderRadius: 30,
                }}
              >
                <Info size={18} color="#fff" />
              </TouchableOpacity>

              {/* Description Drawer */}
              {showDescription && (
                <Animated.View
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    backgroundColor: "#1e293b",
                    borderTopLeftRadius: 16,
                    borderTopRightRadius: 16,
                    padding: 20,
                    transform: [{ translateY: slideAnim }],
                  }}
                >
                  {/* Close button inside drawer */}
                  <TouchableOpacity
                    onPress={() => setShowDescription(false)}
                    style={{ alignSelf: "flex-end" }}
                  >
                    <Text style={{ color: "#0095cf", fontSize: 16 }}>Close</Text>
                  </TouchableOpacity>

                  {/* Content */}
                  <View style={{ marginTop: 10, marginBottom: 80 }}>
                    {/* Date + Time */}
                    <Text
                      style={{
                        color: "#ccc",
                        fontSize: 12,
                        fontWeight: "600",
                        marginBottom: 5,
                      }}
                    >
                      Captured On:
                    </Text>
                    <Text
                      style={{
                        color: "#fff",
                        fontSize: 14,
                        marginBottom: 15,
                      }}
                    >
                      {formatDateTime(selectedImage.timestamp).formattedDate} ·{" "}
                      {formatDateTime(selectedImage.timestamp).formattedTime}
                    </Text>

                    {/* Description */}
                    <Text
                      style={{
                        color: "#ccc",
                        fontSize: 12,
                        fontWeight: "600",
                        marginBottom: 5,
                      }}
                    >
                      Description:
                    </Text>
                    <Text
                      style={{
                        color: "#eee",
                        fontSize: 14,
                        lineHeight: 20,
                      }}
                    >
                      {selectedImage.description || "No description available"}
                    </Text>
                  </View>
                </Animated.View>
              )}
            </>
          )}
        </View>
      </Modal>
    </View>
  );
};

export default ImageGalleryScreen;
