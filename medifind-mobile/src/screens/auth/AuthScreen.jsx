import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  HeartPulse,
  User,
  Stethoscope,
  Building2,
  Mail,
  Lock,
  Phone,
  MapPin,
  Navigation,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { API_BASE_URL } from '../../config/api';
import { useAuth } from '../../context/AuthContext';
import { getCurrentLocation } from '../../utils/location';
import { SPECIALTIES } from '../../data/symptomMap';
import ForgotPasswordModal from './ForgotPasswordModal';

const ROLES = [
  { id: 'patient', label: 'Patient', Icon: User },
  { id: 'doctor', label: 'Doctor', Icon: Stethoscope },
  { id: 'hospital', label: 'Hospital', Icon: Building2 },
];

export default function AuthScreen() {
  const {
    login,
    signup,
    loginDemoPatient,
    loginDemoDoctor,
    loginDemoHospital,
    demoDoctors,
    demoHospitals,
  } = useAuth();

  const [role, setRole] = useState('patient');
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [phone, setPhone] = useState('');

  // Location state
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState(null);
  const [detectingGps, setDetectingGps] = useState(false);

  // Doctor fields
  const [specialty, setSpecialty] = useState(SPECIALTIES[0] || 'General Medicine');
  const [qualifications, setQualifications] = useState('MBBS, MD');
  const [experience, setExperience] = useState('8');
  const [clinicName, setClinicName] = useState('');
  const [fee, setFee] = useState('500');

  // Hospital fields
  const [hospitalAddress, setHospitalAddress] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForgot, setShowForgot] = useState(false);

  const handleUseCurrentGps = async () => {
    setError('');
    setDetectingGps(true);
    try {
      const loc = await getCurrentLocation();
      setCoords({ lat: loc.lat, lng: loc.lng });
      if (role === 'hospital') {
        setHospitalAddress(loc.address);
      } else {
        setAddress(loc.address);
      }
    } catch (err) {
      setError(err?.message || 'Could not detect GPS location.');
    } finally {
      setDetectingGps(false);
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await login({ email, password, role });
      } else {
        if (!name.trim()) {
          setError('Full name is required.');
          setLoading(false);
          return;
        }
        const resolvedAddress = role === 'hospital' ? hospitalAddress.trim() : address.trim();
        await signup({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
          role,
          location: {
            address: resolvedAddress,
            coordinates: coords || undefined,
          },
          ...(role === 'doctor'
            ? {
                specialty,
                qualifications: qualifications.trim(),
                experience: Number(experience) || 5,
                clinic: clinicName.trim() || `${name.trim()} Clinic`,
                clinicName: clinicName.trim() || `${name.trim()} Clinic`,
                address: resolvedAddress || 'Downtown Medical Plaza',
                fee: Number(fee) || 500,
              }
            : {}),
          ...(role === 'hospital'
            ? {
                clinicName: clinicName.trim(),
                hospitalAddress: hospitalAddress.trim(),
              }
            : {}),
        });
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Check server connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (targetRole, specificEmail) => {
    setError('');
    setLoading(true);
    try {
      if (targetRole === 'patient') await loginDemoPatient();
      else if (targetRole === 'doctor') await loginDemoDoctor(specificEmail);
      else await loginDemoHospital(specificEmail);
    } catch (err) {
      setError(err?.message || `Unable to reach backend at ${API_BASE_URL}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand Header */}
          <View style={styles.brandHeader}>
            <View style={styles.logoBadge}>
              <HeartPulse size={28} color="#ffffff" />
            </View>
            <Text style={styles.brandName}>MediFind</Text>
            <Text style={styles.brandTagline}>
              Instant Doctor Discovery, Live Queue & Smart Travel Alerts
            </Text>
          </View>

          {/* Role Selector */}
          <View style={styles.roleTabs}>
            {ROLES.map(({ id, label, Icon }) => {
              const active = role === id;
              return (
                <TouchableOpacity
                  key={id}
                  style={[styles.roleTab, active && styles.roleTabActive]}
                  onPress={() => {
                    setRole(id);
                    setError('');
                  }}
                  activeOpacity={0.85}
                >
                  <Icon size={16} color={active ? '#ffffff' : COLORS.textSecondary} />
                  <Text style={[styles.roleTabText, active && styles.roleTabTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            <View style={styles.modeSwitch}>
              <TouchableOpacity
                style={[styles.modeBtn, mode === 'signin' && styles.modeBtnActive]}
                onPress={() => {
                  setMode('signin');
                  setError('');
                }}
              >
                <Text style={[styles.modeText, mode === 'signin' && styles.modeTextActive]}>
                  Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeBtn, mode === 'signup' && styles.modeBtnActive]}
                onPress={() => {
                  setMode('signup');
                  setError('');
                }}
              >
                <Text style={[styles.modeText, mode === 'signup' && styles.modeTextActive]}>
                  Create Account
                </Text>
              </TouchableOpacity>
            </View>

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {mode === 'signup' && (
              <>
                <Text style={styles.label}>
                  {role === 'hospital' ? 'Reception Admin Name' : 'Full Name'}
                </Text>
                <View style={styles.inputWrap}>
                  <User size={16} color={COLORS.textMuted} />
                  <TextInput
                    style={styles.input}
                    value={name}
                    onChangeText={setName}
                    placeholder={role === 'doctor' ? 'Dr. Priya Sharma' : 'Alex Morgan'}
                    placeholderTextColor={COLORS.textMuted}
                  />
                </View>

                <Text style={styles.label}>Phone Number</Text>
                <View style={styles.inputWrap}>
                  <Phone size={16} color={COLORS.textMuted} />
                  <TextInput
                    style={styles.input}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="+91 98765 43210"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="phone-pad"
                  />
                </View>
              </>
            )}

            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputWrap}>
              <Mail size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <Text style={styles.label}>Password</Text>
            <View style={styles.inputWrap}>
              <Lock size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPass}
              />
              <TouchableOpacity onPress={() => setShowPass((v) => !v)}>
                {showPass ? (
                  <EyeOff size={18} color={COLORS.textMuted} />
                ) : (
                  <Eye size={18} color={COLORS.textMuted} />
                )}
              </TouchableOpacity>
            </View>

            {mode === 'signin' && (
              <TouchableOpacity
                onPress={() => setShowForgot(true)}
                style={styles.forgotLink}
              >
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
            )}

            {mode === 'signup' && role === 'doctor' && (
              <>
                <Text style={styles.label}>Specialty</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginBottom: 12 }}
                >
                  {SPECIALTIES.map((sp) => {
                    const active = specialty === sp;
                    return (
                      <TouchableOpacity
                        key={sp}
                        onPress={() => setSpecialty(sp)}
                        style={[styles.specChip, active && styles.specChipActive]}
                      >
                        <Text style={[styles.specChipText, active && { color: '#fff' }]}>
                          {sp}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Qualifications</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={qualifications}
                      onChangeText={setQualifications}
                      placeholder="MBBS, MD"
                    />
                  </View>
                  <View style={{ width: 90 }}>
                    <Text style={styles.label}>Exp (yrs)</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={experience}
                      onChangeText={setExperience}
                      keyboardType="number-pad"
                    />
                  </View>
                </View>

                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Clinic Name</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={clinicName}
                      onChangeText={setClinicName}
                      placeholder="Apex Heart Clinic"
                    />
                  </View>
                  <View style={{ width: 100 }}>
                    <Text style={styles.label}>Fee (₹)</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={fee}
                      onChangeText={setFee}
                      keyboardType="number-pad"
                    />
                  </View>
                </View>
              </>
            )}

            {mode === 'signup' && role === 'hospital' && (
              <>
                <Text style={styles.label}>Hospital / Clinic Name (Required)</Text>
                <TextInput
                  style={[styles.plainInput, { marginBottom: 12 }]}
                  value={clinicName}
                  onChangeText={setClinicName}
                  placeholder="Harbourview Medical Centre"
                />
              </>
            )}

            {mode === 'signup' && (
              <View style={styles.locationBlock}>
                <View style={styles.locationHeader}>
                  <Text style={styles.label}>
                    {role === 'patient' ? 'Your Location' : 'Clinic / Hospital Address'}
                  </Text>
                  <TouchableOpacity
                    onPress={handleUseCurrentGps}
                    disabled={detectingGps}
                    style={styles.gpsInlineBtn}
                  >
                    {detectingGps ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                      <Navigation size={13} color={COLORS.primary} />
                    )}
                    <Text style={styles.gpsInlineText}>
                      {detectingGps ? 'Locating...' : 'Use Current Location'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.inputWrap}>
                  <MapPin size={16} color={COLORS.textMuted} />
                  <TextInput
                    style={styles.input}
                    value={role === 'hospital' ? hospitalAddress : address}
                    onChangeText={role === 'hospital' ? setHospitalAddress : setAddress}
                    placeholder="Street, neighborhood, or tap Use Current Location"
                    placeholderTextColor={COLORS.textMuted}
                  />
                </View>
                {coords && (
                  <Text style={styles.coordsHint}>
                    GPS pinned: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </Text>
                )}
              </View>
            )}

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {mode === 'signin' ? 'Sign In' : 'Create Account'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* 1-Tap Demo Accounts */}
          <View style={styles.demoSection}>
            <View style={styles.demoHeader}>
              <Sparkles size={15} color={COLORS.primary} />
              <Text style={styles.demoHeaderText}>Instant 1-Tap Demo Login</Text>
            </View>

            <View style={styles.demoRow}>
              <TouchableOpacity
                style={styles.demoBtn}
                onPress={() => handleDemoLogin('patient')}
                disabled={loading}
              >
                <User size={15} color={COLORS.primary} />
                <Text style={styles.demoBtnText}>Demo Patient</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.demoBtn}
                onPress={() => handleDemoLogin('doctor')}
                disabled={loading}
              >
                <Stethoscope size={15} color={COLORS.accent} />
                <Text style={styles.demoBtnText}>Demo Doctor</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.demoBtn}
                onPress={() => handleDemoLogin('hospital')}
                disabled={loading}
              >
                <Building2 size={15} color="#7c3aed" />
                <Text style={styles.demoBtnText}>Demo Hospital</Text>
              </TouchableOpacity>
            </View>

            {demoDoctors.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginTop: 10 }}
              >
                {demoDoctors.slice(0, 6).map((doc) => (
                  <TouchableOpacity
                    key={doc.id}
                    style={styles.quickChip}
                    onPress={() => handleDemoLogin('doctor', doc.email)}
                  >
                    <Text style={styles.quickChipName}>{doc.name}</Text>
                    <Text style={styles.quickChipSub}>{doc.specialty}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {demoHospitals.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginTop: 8 }}
              >
                {demoHospitals.map((h) => (
                  <TouchableOpacity
                    key={h.id}
                    style={[styles.quickChip, { borderColor: '#ddd6fe', backgroundColor: '#f5f3ff' }]}
                    onPress={() => handleDemoLogin('hospital', h.email)}
                  >
                    <Text style={[styles.quickChipName, { color: '#5b21b6' }]}>
                      {h.clinicName}
                    </Text>
                    <Text style={styles.quickChipSub}>Reception TV</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <Text style={styles.apiFoot}>API Server: {API_BASE_URL}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ForgotPasswordModal
        visible={showForgot}
        onClose={() => setShowForgot(false)}
        initialEmail={email}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  brandHeader: { alignItems: 'center', marginTop: 8, marginBottom: 20 },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  brandName: { fontSize: 26, fontWeight: '800', color: COLORS.text },
  brandTagline: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 16,
  },
  roleTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.borderLight,
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  roleTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
  },
  roleTabActive: { backgroundColor: COLORS.primary },
  roleTabText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  roleTabTextActive: { color: '#ffffff' },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeSwitch: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    marginBottom: 14,
  },
  modeBtn: { flex: 1, paddingBottom: 10, alignItems: 'center' },
  modeBtnActive: { borderBottomWidth: 2.5, borderBottomColor: COLORS.primary },
  modeText: { fontSize: 14, fontWeight: '600', color: COLORS.textMuted },
  modeTextActive: { color: COLORS.primary, fontWeight: '800' },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: COLORS.danger, fontSize: 12, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.bg,
    marginBottom: 12,
  },
  input: { flex: 1, fontSize: 14, color: COLORS.text },
  plainInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.bg,
    fontSize: 14,
    color: COLORS.text,
  },
  twoCol: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  forgotLink: { alignSelf: 'flex-end', marginBottom: 14, marginTop: -4 },
  forgotText: { fontSize: 12, fontWeight: '700', color: COLORS.accent },
  specChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    marginRight: 8,
  },
  specChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  specChipText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  locationBlock: { marginTop: 2 },
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  gpsInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  gpsInlineText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  coordsHint: { fontSize: 11, color: COLORS.primary, marginTop: -6, marginBottom: 10 },
  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  demoSection: {
    marginTop: 18,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  demoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  demoHeaderText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  demoRow: { flexDirection: 'row', gap: 8 },
  demoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  demoBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    marginRight: 8,
  },
  quickChipName: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  quickChipSub: { fontSize: 10, color: COLORS.textMuted },
  apiFoot: {
    marginTop: 10,
    fontSize: 10,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
});
