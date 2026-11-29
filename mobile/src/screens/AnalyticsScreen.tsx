import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomButton } from '../components/CustomButton';
import { api } from '../services/api';
import { localDateKey, offsetDays } from '../services/dates';
import { colors } from '../theme';
import { DateRangeSummary } from '../types';

export const AnalyticsScreen = () => {
  const [days, setDays] = useState(7);
  const [summary, setSummary] = useState<DateRangeSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const refresh = () => setReload(value => value + 1);
  const end = new Date();
  const endDate = localDateKey(end);
  const startDate = localDateKey(offsetDays(end, 1 - days));
  const displayed = summary?.startDate === startDate && summary.endDate === endDate ? summary : null;

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError(false);
    api.getRangeSummary(startDate, endDate).then(response => {
      if (!response.success || !response.data) throw new Error(response.message);
      if (active) setSummary(response.data);
    }).catch(() => {
      if (active) setError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [startDate, endDate, reload]));

  const maxCalories = Math.max(1, displayed?.dailyCalorieTarget ?? 0,
    ...(displayed?.dailySummaries.map(day => day.totalCaloriesConsumed) ?? []));
  const nutrition = displayed ? [
    { name: 'Protein', value: displayed.averageDailyProtein, color: colors.protein },
    { name: 'Carbs', value: displayed.averageDailyCarbs, color: colors.carbs },
    { name: 'Chất béo', value: displayed.averageDailyFat, color: colors.fat },
  ] : [];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading && Boolean(displayed)} onRefresh={refresh} tintColor={colors.primary} />}
      >
        <Text style={styles.title}>Thống kê dinh dưỡng</Text>
        <View style={styles.periods}>
          {[7, 30].map(period => (
            <TouchableOpacity
              key={period}
              testID={`analytics-period-${period}`}
              accessibilityRole="button"
              accessibilityState={{ selected: days === period }}
              style={[styles.period, days === period && styles.selected]}
              onPress={() => setDays(period)}
            >
              <Text style={styles.text}>{period} ngày</Text>
            </TouchableOpacity>
          ))}
        </View>
        {loading && !displayed ? <ActivityIndicator color={colors.primary} accessibilityLabel="Đang tải thống kê" /> : null}
        {error ? <CustomButton title="Không thể tải thống kê. Thử lại" testID="analytics-retry" variant="outline" onPress={refresh} /> : null}
        {displayed && (
          <>
            <View style={styles.card}>
              <Text style={styles.heading}>Trung bình mỗi ngày</Text>
              <Text style={styles.value}>{Math.round(displayed.averageDailyCalories)} kcal</Text>
              <Text style={styles.text}>Mục tiêu mỗi ngày {Math.round(displayed.dailyCalorieTarget)} kcal</Text>
              <View style={styles.periods}>
                {nutrition.map(macro => (
                  <View key={macro.name} style={styles.macro}>
                    <Text style={styles.text}>{macro.name}</Text>
                    <Text style={[styles.value, { color: macro.color }]}>{Math.round(macro.value)} g</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.card}>
              <Text style={styles.heading}>Calo theo ngày</Text>
              {!displayed.dailySummaries.some(day => day.mealCount > 0) && (
                <Text style={styles.text}>Chưa ghi bữa ăn trong khoảng này.</Text>
              )}
              {displayed.dailySummaries.map(day => (
                <View key={day.date} style={styles.row}>
                  <Text style={styles.text}>{day.date.slice(8, 10)}/{day.date.slice(5, 7)}</Text>
                  <View style={styles.track}>
                    <View style={[styles.bar, { width: `${(day.totalCaloriesConsumed / maxCalories) * 100}%` }]} />
                  </View>
                  <Text style={[styles.text, styles.calorie]}>{Math.round(day.totalCaloriesConsumed)} kcal</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, gap: 14 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800' },
  heading: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  periods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  period: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 12 },
  selected: { borderColor: colors.primary },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 16 },
  text: { color: colors.secondaryText, fontVariant: ['tabular-nums'] },
  value: { color: colors.text, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  macro: { flexGrow: 1, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 5 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: colors.primary },
  calorie: { minWidth: 74, textAlign: 'right' },
});
