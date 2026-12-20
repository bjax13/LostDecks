import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import { pinImageHue, pinImageUrl, pinSetCode } from "../lib/pinImage";
import { colors, spacing } from "../theme/colors";
import { AppText } from "./ui/AppText";

export function PinThumbnail({
  pinId,
  name,
  imageVersion,
  size = 72,
}: {
  pinId: string;
  name: string;
  imageVersion?: number;
  size?: number;
}) {
  const uri = pinImageUrl(pinId, 96, imageVersion ?? 0);
  const hue = pinImageHue(pinSetCode(pinId));

  return (
    <View
      style={[styles.wrap, { width: size, height: size, backgroundColor: `hsl(${hue}, 35%, 22%)` }]}
    >
      {uri ? (
        <Image source={{ uri }} style={styles.image} contentFit="cover" transition={200} />
      ) : (
        <AppText variant="caption" style={styles.fallback}>
          {name.slice(0, 2).toUpperCase()}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 10,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  fallback: {
    textAlign: "center",
    padding: spacing.xs,
  },
});
