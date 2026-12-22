import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Volume2, VolumeX } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { VOICE_LANGUAGES } from '../utils/voiceAlert';

export default function VoiceLanguageBar({
  language,
  onChangeLanguage,
  muted,
  onToggleMute,
  compact = false,
  dark = false,
}) {
  return (
    <View style={[styles.row, dark && styles.rowDark]}>
      <TouchableOpacity
        onPress={onToggleMute}
        style={[
          styles.muteBtn,
          muted ? styles.muteBtnOff : styles.muteBtnOn,
          dark && styles.muteBtnDark,
        ]}
        activeOpacity={0.8}
      >
        {muted ? (
          <VolumeX size={16} color={dark ? '#f87171' : COLORS.danger} />
        ) : (
          <Volume2 size={16} color={dark ? '#2dd4bf' : COLORS.primary} />
        )}
      </TouchableOpacity>

      <View style={styles.langGroup}>
        {VOICE_LANGUAGES.map((opt) => {
          const active = language === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              onPress={() => onChangeLanguage(opt.id)}
              activeOpacity={0.8}
              style={[
                styles.langChip,
                dark && styles.langChipDark,
                active && (dark ? styles.langChipActiveDark : styles.langChipActive),
              ]}
            >
              <Text
                style={[
                  styles.langText,
                  dark && styles.langTextDark,
                  active && styles.langTextActive,
                ]}
              >
                {compact ? opt.short : opt.short}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowDark: {},
  muteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  muteBtnOn: {
    backgroundColor: COLORS.primarySoft,
    borderColor: '#99f6e4',
  },
  muteBtnOff: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: '#fecaca',
  },
  muteBtnDark: {
    backgroundColor: '#1e293b',
    borderColor: '#334155',
  },
  langGroup: {
    flexDirection: 'row',
    backgroundColor: COLORS.borderLight,
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  langChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  langChipDark: {
    backgroundColor: 'transparent',
  },
  langChipActive: {
    backgroundColor: COLORS.primary,
  },
  langChipActiveDark: {
    backgroundColor: '#0d9488',
  },
  langText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  langTextDark: {
    color: '#94a3b8',
  },
  langTextActive: {
    color: '#ffffff',
  },
});
