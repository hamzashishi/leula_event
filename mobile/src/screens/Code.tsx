import { useEffect, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { useAuth } from '../auth'
import { C } from '../theme'
import { Btn, Screen } from '../ui'
import { friendly } from './Login'

export default function Code({ phone, onBack }: { phone: string; onBack: () => void }) {
  const { verifyCode, requestCode } = useAuth()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [wait, setWait] = useState(30)
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])
  const verify = async () => {
    setBusy(true); setErr('')
    try { await verifyCode(phone, code) } catch (e) { setErr(friendly(e)); setBusy(false) }
  }
  const resend = async () => {
    try { await requestCode(phone); setWait(30); setErr('') } catch (e) { setErr(friendly(e)) }
  }
  return (
    <Screen>
      <Pressable onPress={onBack} style={{ padding: 18 }}><Text style={{ color: C.brand, fontSize: 17, fontWeight: '600' }}>‹ Change number</Text></Pressable>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.text, textAlign: 'center' }}>Enter your code</Text>
        <Text style={{ color: C.muted, textAlign: 'center', marginTop: 6, marginBottom: 26 }}>We sent a code to {phone}. It expires in a few minutes.</Text>
        <TextInput value={code} onChangeText={(t) => setCode(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} autoFocus
          accessibilityLabel="Code from SMS" textContentType="oneTimeCode" autoComplete="sms-otp"
          style={{ backgroundColor: C.white, borderRadius: 16, borderWidth: 1.5, borderColor: C.brand, padding: 18, fontSize: 34, letterSpacing: 14, textAlign: 'center', color: C.text, fontWeight: '800' }} />
        {!!err && <Text style={{ color: C.bad, marginTop: 10, textAlign: 'center' }}>{err}</Text>}
        <View style={{ height: 18 }} />
        <Btn title="Verify and open my gate" onPress={verify} loading={busy} disabled={code.length < 4} />
        <Pressable onPress={resend} disabled={wait > 0} style={{ padding: 18 }}>
          <Text style={{ textAlign: 'center', color: wait > 0 ? C.muted : C.brand, fontWeight: '600' }}>{wait > 0 ? `Send a new code in 0:${String(wait).padStart(2, '0')}` : 'Send a new code'}</Text>
        </Pressable>
      </View>
    </Screen>
  )
}
