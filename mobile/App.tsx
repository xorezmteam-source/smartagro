import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import * as Network from 'expo-network'
import AsyncStorage from '@react-native-async-storage/async-storage'
import axios from 'axios'

// FastAPI Railway/HF manzilingizni shu yerga qo'ying (yoki EXPO_PUBLIC_API_URL dan oladi)
const PREDICT_API_URL = process.env.EXPO_PUBLIC_FASTAPI_URL || 'http://10.0.2.2:7860/predict'
const PRIVACY_URL = 'https://smartagro-zeta.vercel.app/privacy'
const HISTORY_KEY = '@smartagro_scan_history_v1'

interface Treatment {
  name: string
  dose?: string
  frequency?: string
  method?: string
}

interface ScanResult {
  id: string
  createdAt: string
  imageUri: string
  crop: string
  disease_name: string
  confidence: number
  is_uncertain: boolean
  is_healthy?: boolean
  severity?: string
  message_uz?: string
  treatment: Treatment[]
  prevention?: string
  feedback?: 'correct' | 'wrong' | null
}

const CROPS = ['Pomidor', 'Paxta', 'Sholi', "Bug'doy", 'Kartoshka', 'Uzum']

export default function App() {
  const [selectedCrop, setSelectedCrop] = useState('Pomidor')
  const [imageUri, setImageUri] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [isOffline, setIsOffline] = useState(false)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [history, setHistory] = useState<ScanResult[]>([])

  useEffect(() => {
    AsyncStorage.getItem(HISTORY_KEY).then((raw) => {
      if (raw) {
        try {
          setHistory(JSON.parse(raw))
        } catch {}
      }
    })
    Network.getNetworkStateAsync().then((s) => setIsOffline(!s.isConnected)).catch(() => {})
  }, [])

  const saveHistory = async (items: ScanResult[]) => {
    const trimmed = items.slice(0, 20)
    setHistory(trimmed)
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed))
  }

  const pickImage = async (fromCamera: boolean) => {
    const net = await Network.getNetworkStateAsync().catch(() => ({ isConnected: true }))
    setIsOffline(!net.isConnected)
    if (!net.isConnected) {
      Alert.alert("Internet yo'q", "AI tahlili uchun internetga ulaning yoki tarixni ko'ring.")
      return
    }

    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) {
      Alert.alert('Ruxsat kerak', 'Bargni skanerlash uchun kamera/galereya ruxsatini bering.')
      return
    }

    const picked = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.75, allowsEditing: true })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.75, allowsEditing: true })

    if (picked.canceled || !picked.assets?.[0]?.uri) return

    const uri = picked.assets[0].uri
    setImageUri(uri)
    setLoading(true)
    setResult(null)

    try {
      const form = new FormData()
      form.append('file', {
        uri,
        name: 'leaf.jpg',
        type: 'image/jpeg',
      } as any)

      const res = await axios.post(PREDICT_API_URL, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 20000,
      })
      const d = res.data
      const conf = Number(d.confidence ?? 0.85)
      const entry: ScanResult = {
        id: String(Date.now()),
        createdAt: new Date().toLocaleDateString('uz-UZ'),
        imageUri: uri,
        crop: d.plant_type || selectedCrop,
        disease_name: d.disease_name || 'Nomaʼlum holat',
        confidence: conf,
        is_uncertain: Boolean(d.is_uncertain) || conf < 0.7,
        is_healthy: Boolean(d.is_healthy),
        severity: d.severity || 'moderate',
        message_uz: d.message_uz,
        treatment: Array.isArray(d.treatment) ? d.treatment : [],
        prevention: typeof d.prevention === 'string' ? d.prevention : '',
        feedback: null,
      }
      setResult(entry)
      await saveHistory([entry, ...history])
    } catch (err: any) {
      Alert.alert('Server xatosi', err?.response?.data?.detail || "Tahlil serveriga ulanib bo'lmadi.")
    } finally {
      setLoading(false)
    }
  }

  const markFeedback = async (val: 'correct' | 'wrong') => {
    if (!result) return
    const updated = { ...result, feedback: val }
    setResult(updated)
    await saveHistory(history.map((h) => (h.id === updated.id ? updated : h)))
    Alert.alert('Rahmat!', val === 'correct' ? 'Tashxis tasdiqlandi.' : 'Agronom tekshiruviga yuborildi.')
  }

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.brand}>🌿 Fermerchi.uz · Smart Agro AI</Text>
          <Text style={styles.sub}>Barg kasalliklarini kamera orqali aniqlash (v1.0 Android)</Text>
        </View>

        {isOffline && (
          <View style={styles.offlineBox}>
            <Text style={styles.offlineText}>⚠️ Internet aloqasi yo‘q — saqlangan tarixni ko‘rishingiz mumkin.</Text>
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
          {CROPS.map((crop) => (
            <TouchableOpacity
              key={crop}
              onPress={() => setSelectedCrop(crop)}
              style={[styles.chip, selectedCrop === crop && styles.chipActive]}
            >
              <Text style={[styles.chipText, selectedCrop === crop && { color: '#fff' }]}>{crop}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.btnRow}>
          <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={() => pickImage(true)}>
            <Text style={styles.btnText}>📸 Kamera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, styles.btnDark]} onPress={() => pickImage(false)}>
            <Text style={styles.btnText}>🖼️ Galereya</Text>
          </TouchableOpacity>
        </View>

        {imageUri && <Image source={{ uri: imageUri }} style={styles.preview} />}
        {loading && <ActivityIndicator size="large" color="#2d6a2f" style={{ marginVertical: 20 }} />}

        {result && (
          <View style={styles.card}>
            {result.is_uncertain ? (
              <View style={styles.warnBox}>
                <Text style={styles.warnTitle}>
                  ⚠️ Aniq emas ({Math.round(result.confidence * 100)}% &lt; 70%)
                </Text>
                <Text style={styles.bodyText}>
                  {result.message_uz ||
                    "Noto'g'ri dori tavsiya qilmaslik uchun bargni yorug' joyda, yaqinroqdan qayta suratga oling."}
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.resTitle}>{result.disease_name}</Text>
                <Text style={styles.meta}>
                  {result.crop} · Ishonch: {Math.round(result.confidence * 100)}% · Xavf: {result.severity}
                </Text>
                {result.treatment.map((t, i) => (
                  <View key={i} style={styles.treatBox}>
                    <Text style={{ fontWeight: '700', color: '#1a1208' }}>💊 {t.name}</Text>
                    <Text style={{ color: '#4a3520', fontSize: 13 }}>
                      {t.method || `${t.dose || ''} — ${t.frequency || ''}`}
                    </Text>
                  </View>
                ))}
                {!!result.prevention && (
                  <Text style={[styles.bodyText, { marginTop: 8 }]}>🛡️ Oldini olish: {result.prevention}</Text>
                )}
              </>
            )}

            <View style={[styles.btnRow, { marginTop: 14 }]}>
              <TouchableOpacity style={[styles.fbBtn, result.feedback === 'correct' && styles.fbYes]} onPress={() => markFeedback('correct')}>
                <Text style={{ fontWeight: '700' }}>✅ To‘g‘ri</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.fbBtn, result.feedback === 'wrong' && styles.fbNo]} onPress={() => markFeedback('wrong')}>
                <Text style={{ fontWeight: '700' }}>❌ Noto‘g‘ri</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {history.length > 0 && (
          <View style={{ marginTop: 18 }}>
            <Text style={styles.sectionTitle}>Skanerlash tarixi ({history.length})</Text>
            {history.slice(0, 6).map((h) => (
              <View key={h.id} style={styles.histRow}>
                <Text style={{ fontWeight: '700', color: '#1a1208' }}>{h.disease_name}</Text>
                <Text style={{ fontSize: 12, color: '#6b5a45' }}>
                  {h.crop} · {Math.round(h.confidence * 100)}% · {h.createdAt}
                </Text>
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity onPress={() => Linking.openURL(PRIVACY_URL)} style={{ marginTop: 28, alignItems: 'center' }}>
          <Text style={{ fontSize: 12, color: '#2d6a2f', textDecorationLine: 'underline' }}>
            Maxfiylik siyosati (Privacy Policy)
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fafaf7' },
  container: { padding: 18, paddingBottom: 40 },
  header: { backgroundColor: '#1a1208', borderRadius: 18, padding: 18 },
  brand: { fontSize: 20, fontWeight: '800', color: '#86efac' },
  sub: { fontSize: 12.5, color: 'rgba(255,255,255,0.72)', marginTop: 4 },
  offlineBox: { backgroundColor: '#fef3c7', padding: 10, borderRadius: 10, marginTop: 10 },
  offlineText: { color: '#92400e', fontSize: 12.5, fontWeight: '600' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#e8f0e9', marginRight: 8 },
  chipActive: { backgroundColor: '#2d6a2f' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#1a1208' },
  btnRow: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  btnPrimary: { backgroundColor: '#2d6a2f' },
  btnDark: { backgroundColor: '#1a1208' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  preview: { width: '100%', height: 220, borderRadius: 14, marginTop: 14 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginTop: 14, borderWidth: 1, borderColor: '#e5e7eb' },
  warnBox: { backgroundColor: '#fef3c7', borderRadius: 12, padding: 12 },
  warnTitle: { fontSize: 15, fontWeight: '800', color: '#b45309', marginBottom: 4 },
  resTitle: { fontSize: 18, fontWeight: '800', color: '#1a1208' },
  meta: { fontSize: 12.5, color: '#2d6a2f', fontWeight: '700', marginVertical: 6 },
  treatBox: { backgroundColor: '#e8f0e9', borderRadius: 10, padding: 10, marginTop: 8 },
  bodyText: { fontSize: 13, color: '#4a3520', lineHeight: 19 },
  fbBtn: { flex: 1, padding: 10, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center' },
  fbYes: { backgroundColor: '#bbf7d0' },
  fbNo: { backgroundColor: '#fecaca' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#1a1208', marginBottom: 8 },
  histRow: { backgroundColor: '#fff', padding: 12, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: '#ece7df' },
})
