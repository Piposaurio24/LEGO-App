// Live camera preview with a light, shared by "Find it" and the barcode scanner.
// Handles asking for access, a camera that won't start, and leaving the screen.
import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, Spacing } from '@/constants/theme';
import { useT } from '@/hooks/use-settings';

/** The two formats on LEGO boxes. */
const BARCODES: { barcodeTypes: BarcodeType[] } = { barcodeTypes: ['ean13', 'upc_a'] };

type Props = {
  /** Shown above the button that asks for the camera. */
  title: string;
  why: string;
  caption?: string;
  accessibilityLabel: string;
  /** Turns on barcode reading. Called again and again while a barcode is in view. */
  onBarcode?: (data: string) => void;
};

export function LiveCamera({ title, why, caption, accessibilityLabel, onBarcode }: Props) {
  const t = useT();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [failed, setFailed] = useState(false);
  // Only one camera preview may run at a time, so drop it when this screen is covered.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        setTorch(false);
      };
    }, []),
  );

  let body: ReactNode;
  if (!permission) {
    body = <ActivityIndicator />;
  } else if (!permission.granted) {
    const canAsk = permission.canAskAgain;
    body = (
      <>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {canAsk ? why : t('camera.denied')}
        </ThemedText>
        <Pressable
          onPress={() => (canAsk ? requestPermission() : Linking.openSettings())}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText style={styles.buttonText}>{canAsk ? t('camera.enable') : t('camera.openSettings')}</ThemedText>
        </Pressable>
      </>
    );
  } else if (failed) {
    body = (
      <>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('camera.error')}
        </ThemedText>
        <Pressable
          onPress={() => setFailed(false)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText style={styles.buttonText}>{t('common.tryAgain')}</ThemedText>
        </Pressable>
      </>
    );
  } else if (focused) {
    return (
      <View style={styles.frame}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          animateShutter={false}
          onMountError={() => setFailed(true)}
          accessibilityLabel={accessibilityLabel}
          barcodeScannerSettings={onBarcode && BARCODES}
          onBarcodeScanned={onBarcode && ((r) => onBarcode(r.data))}
        />
        {caption ? (
          <View style={styles.captionWrap} pointerEvents="none">
            <ThemedText type="small" style={styles.caption}>
              {caption}
            </ThemedText>
          </View>
        ) : null}
        <Pressable
          onPress={() => setTorch((v) => !v)}
          accessibilityRole="switch"
          accessibilityState={{ checked: torch }}
          accessibilityLabel={t('camera.light')}
          style={({ pressed }) => [styles.torch, torch && styles.torchOn, { opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText type="smallBold" style={torch ? styles.torchTextOn : styles.torchText}>
            {torch ? t('camera.lightOn') : t('camera.lightOff')}
          </ThemedText>
        </Pressable>
      </View>
    );
  } else {
    body = null;
  }

  return (
    <ThemedView type="backgroundSelected" style={[styles.frame, styles.placeholder]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {body}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  frame: { height: 320, borderRadius: Spacing.four, overflow: 'hidden', backgroundColor: '#000' },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.four },
  centerText: { textAlign: 'center' },
  button: { backgroundColor: Accent, borderRadius: Spacing.three, paddingVertical: Spacing.two, paddingHorizontal: Spacing.four },
  buttonText: { color: '#ffffff', fontWeight: 700 },
  captionWrap: { position: 'absolute', left: Spacing.two, right: Spacing.two, top: Spacing.two, alignItems: 'center' },
  caption: {
    color: '#ffffff',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    overflow: 'hidden',
    textAlign: 'center',
  },
  torch: {
    position: 'absolute',
    right: Spacing.two,
    bottom: Spacing.two,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 999,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  torchOn: { backgroundColor: '#FFD43B' },
  torchText: { color: '#ffffff' },
  torchTextOn: { color: '#000000' },
});
