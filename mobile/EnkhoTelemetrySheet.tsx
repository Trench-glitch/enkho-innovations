/**
 * ENKHO Mobile Companion — Autonomous Telemetry & Case Study Sheet (Expo / React Native)
 * Built strictly with Reanimated 4, Gesture Handler, react-native-worklets (`scheduleOnRN`),
 * compiler-safe `.get()` / `.set()`, Apple spring parameters, and causal-frame `expo-haptics`.
 *
 * Install in an Expo SDK 53+ (New Architecture) project:
 *   npx expo install react-native-reanimated react-native-worklets react-native-gesture-handler expo-haptics
 */
import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Extrapolation,
  Easing,
  useReducedMotion,
  ReduceMotion,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';

const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const SHEET_HEIGHT = 440;

/** Exponential-decay momentum projection (Apple UIScrollView deceleration rate) */
function project(velocity: number, decelerationRate = 0.998): number {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Rubber-band resistance past natural top edge */
function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/**
 * Press feedback primitive: 120ms CSS transition to scale(0.97) on UI runtime.
 * 44pt+ touch target guaranteed via `hitSlop={12}` + `pressRetentionOffset={16}`.
 */
export function EnkhoPressableScale({
  onPress,
  children,
}: {
  onPress: () => void;
  children: React.ReactNode;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={12}
      pressRetentionOffset={16}
    >
      <Animated.View style={[styles.pressableBase, pressed && styles.pressableActive]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Segmented Architecture Filter with sanctioned out-of-flow `width` + `translateX` pill
 * so border-radius never smears under `scaleX`.
 */
export function EnkhoSegmentedControl({
  segments,
  activeIndex,
  onSelect,
}: {
  segments: string[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const [layouts, setLayouts] = useState<Record<number, { x: number; width: number }>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);

  useEffect(() => {
    const l = layouts[activeIndex];
    if (!l) return;
    x.set(withTiming(l.x, { duration: 220, easing: EASE_IN_OUT, reduceMotion: ReduceMotion.System }));
    w.set(withTiming(l.width, { duration: 220, easing: EASE_IN_OUT, reduceMotion: ReduceMotion.System }));
  }, [activeIndex, layouts, x, w]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }],
    width: w.get(),
  }));

  return (
    <View style={styles.segmentTrack}>
      <Animated.View style={[styles.segmentPill, pillStyle]} />
      {segments.map((label, idx) => (
        <Pressable
          key={label}
          hitSlop={8}
          onLayout={(e) => {
            const { x: lx, width } = e.nativeEvent.layout;
            setLayouts((prev) => ({ ...prev, [idx]: { x: lx, width } }));
          }}
          onPress={() => {
            Haptics.selectionAsync();
            onSelect(idx);
          }}
          style={styles.segmentBtn}
        >
          <Text style={[styles.segmentLabel, activeIndex === idx && styles.segmentLabelActive]}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * In-Screen ENKHO Telemetry Sheet with UI-thread pan gesture, velocity handoff,
 * `overshootClamping` on dismissal, and `ReduceMotion.System`.
 */
export function EnkhoTelemetrySheet({ onClose }: { onClose: () => void }) {
  const reduced = useReducedMotion();
  const translateY = useSharedValue(reduced ? 0 : SHEET_HEIGHT);
  const context = useSharedValue(0);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    translateY.set(
      withSpring(0, {
        duration: 300,
        dampingRatio: 0.85,
        reduceMotion: ReduceMotion.System,
      })
    );
  }, [translateY]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-10, 10])
        .onStart(() => {
          context.set(translateY.get());
        })
        .onUpdate((e) => {
          const next = context.get() + e.translationY;
          translateY.set(next >= 0 ? next : rubberband(next, SHEET_HEIGHT));
        })
        .onEnd((e) => {
          const projected = translateY.get() + project(e.velocityY);
          if (projected > SHEET_HEIGHT * 0.4) {
            translateY.set(
              withSpring(
                SHEET_HEIGHT,
                {
                  duration: 300,
                  dampingRatio: 1,
                  velocity: e.velocityY,
                  overshootClamping: true,
                  reduceMotion: ReduceMotion.System,
                },
                (finished) => {
                  if (finished) scheduleOnRN(onClose);
                }
              )
            );
          } else {
            translateY.set(
              withSpring(0, {
                duration: 300,
                dampingRatio: 0.8,
                velocity: e.velocityY,
                reduceMotion: ReduceMotion.System,
              })
            );
            scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Light);
          }
        }),
    [context, onClose, translateY]
  );

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.get(), [0, SHEET_HEIGHT], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, backdropStyle]} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.sheet, sheetStyle]}>
          <View style={styles.grabberWrap}>
            <View style={styles.grabber} />
          </View>

          <Text style={styles.eyebrow}>ENKHO // SYS 01</Text>
          <Text style={styles.title}>Neural Telemetry Fabric</Text>

          <EnkhoSegmentedControl
            segments={['Physics', 'Mesh SLA', 'Enclave']}
            activeIndex={tab}
            onSelect={setTab}
          />

          <EnkhoPressableScale onPress={onClose}>
            <View style={styles.ctaButton}>
              <Text style={styles.ctaLabel}>Acknowledge Telemetry</Text>
            </View>
          </EnkhoPressableScale>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  pressableBase: {
    transform: [{ scale: 1 }],
    transitionProperty: 'transform',
    transitionDuration: '120ms',
    transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
  },
  pressableActive: {
    transform: [{ scale: 0.97 }],
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3, 7, 17, 0.72)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: SHEET_HEIGHT,
    backgroundColor: '#061224',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(198, 255, 46, 0.28)',
    paddingHorizontal: 24,
    paddingBottom: 36,
    gap: 16,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  grabber: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
  },
  eyebrow: {
    color: '#C6FF2E',
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: '600',
  },
  title: {
    color: '#F4F7FB',
    fontSize: 24,
    fontWeight: '700',
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: '#0B192E',
    borderRadius: 999,
    padding: 4,
    position: 'relative',
  },
  segmentPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    backgroundColor: '#C6FF2E',
    borderRadius: 999,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  segmentLabelActive: {
    color: '#050D1F',
  },
  ctaButton: {
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: '#C6FF2E',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  ctaLabel: {
    color: '#050D1F',
    fontSize: 14,
    fontWeight: '700',
  },
});
