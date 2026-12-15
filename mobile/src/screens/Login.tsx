import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native'
import { ApiError, NetworkError } from '../api'
import { useAuth } from '../auth'
import { C } from '../theme'
import { Btn, Logo, Screen } from '../ui'

export const friendly = (e: unknown) =>
  e instanceof NetworkError ? 'Cannot reach the server. Check your internet and try again.' : e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'

export default function Login({ onSent }: { onSent: (phone: string) => void }) {
  const { requestCode } = useAuth()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const send = async () => {
    setBusy(true); setErr('')
    try { await requestCode(phone.trim()); onSent(phone.trim()) } catch (e) { setErr(friendly(e)) } finally { setBusy(false) }
  }
  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <Logo />
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.text, textAlign: 'center', marginTop: 36 }}>Gate staff login</Text>
        <Text style={{ color: C.muted, textAlign: 'center', marginTop: 6, marginBottom: 26 }}>Enter the phone number your organiser gave you. We will send you a code by SMS.</Text>
        <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0713 000 111" autoComplete="tel"
          placeholderTextColor={C.muted} accessibilityLabel="Phone number"
          style={{ backgroundColor: C.white, borderRadius: 16, borderWidth: 1.5, borderColor: C.border, padding: 18, fontSize: 20, color: C.text }} />
        {!!err && <Text style={{ color: C.bad, marginTop: 10 }}>{err}</Text>}
        <View style={{ height: 18 }} />
        <Btn title="Send code" onPress={send} loading={busy} disabled={phone.trim().length < 9} />
      </KeyboardAvoidingView>
    </Screen>
  )
}
