import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { C } from './theme'

export function Screen({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return <SafeAreaView style={{ flex: 1, backgroundColor: dark ? C.navy : C.bg }}>{children}</SafeAreaView>
}
export function Btn({ title, onPress, variant = 'primary', loading, disabled, style }: {
  title: string; onPress: () => void; variant?: 'primary' | 'soft' | 'ghost' | 'danger'; loading?: boolean; disabled?: boolean; style?: ViewStyle
}) {
  const bg = { primary: C.brand, soft: C.brandSoft, ghost: C.white, danger: C.bad }[variant]
  const fg = { primary: C.white, soft: C.brand, ghost: C.text, danger: C.white }[variant]
  return (
    <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, borderWidth: variant === 'ghost' ? 1 : 0, borderColor: C.border }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  )
}
export const Logo = () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 18 }}>✉</Text></View>
    <Text style={{ fontSize: 24, fontWeight: '800', color: C.text }}>Leula Event</Text>
  </View>
)
const s = StyleSheet.create({
  btn: { minHeight: 56, borderRadius: 28, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 17, fontWeight: '700' },
})
