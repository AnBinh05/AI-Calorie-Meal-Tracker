import React, { useState, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, RefreshControl, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { CalorieSummaryCard } from '../components/CalorieSummaryCard';
import { MealCard } from '../components/MealCard';
import { api } from '../services/api';
import { DailySummary } from '../types';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MainTabsParamList, RootStackParamList } from '../navigation/types';
import { localDateKey, offsetDays } from '../services/dates';
import { CustomButton } from '../components/CustomButton';

export const DiaryScreen = ({ navigation }: CompositeScreenProps<BottomTabScreenProps<MainTabsParamList, 'DiaryTab'>, NativeStackScreenProps<RootStackParamList>>) => {
  const [day, setDay] = useState(() => new Date());
  const date = localDateKey(day);
  const today = localDateKey();
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const refresh = () => setReload(current => current + 1);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.getDailySummary(date).then(response => {
      if (!response.success || !response.data) throw new Error(response.message);
      if (active) setSummary(response.data);
    }).catch(() => {
      if (active) setError('Không thể tải nhật ký. Vui lòng thử lại.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [date, reload]));

  const displayedSummary = summary?.date === date ? summary : null;

  const addFavorite = async (id: number) => {
    try {
      const response = await api.createFavoriteFromMeal(id);
      if (!response.success) throw new Error(response.message);
      Alert.alert('Đã lưu bữa yêu thích');
    } catch {
      Alert.alert('Không thể lưu bữa yêu thích', 'Vui lòng thử lại.');
    }
  };

  const handleDeleteMeal = async (id: number) => {
    Alert.alert('Xóa bữa ăn', 'Bạn có chắc chắn muốn xóa bữa ăn này không?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteMeal(id);
            refresh();
          } catch {
            Alert.alert('Lỗi', 'Không thể xóa bữa ăn');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={loading && Boolean(displayedSummary)} onRefresh={refresh} tintColor="#10b981" />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{date === today ? 'Hôm nay' : 'Nhật ký bữa ăn'}</Text>
            <Text style={styles.dateText}>
              {day.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.scanQuickBtn}
            testID="diary-scan"
            onPress={() => navigation.navigate('CameraTab')}
          >
            <Text style={styles.scanQuickText}>📸 Chụp bữa ăn</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.header}>
          <TouchableOpacity testID="diary-previous-day" accessibilityRole="button" accessibilityLabel="Ngày trước" onPress={() => setDay(current => offsetDays(current, -1))}>
            <Text style={styles.dateText}>‹ Ngày trước</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="diary-next-day" accessibilityRole="button" accessibilityLabel="Ngày sau" accessibilityState={{ disabled: date === today }} disabled={date === today} onPress={() => setDay(current => offsetDays(current, 1))}>
            <Text style={styles.dateText}>Ngày sau ›</Text>
          </TouchableOpacity>
        </View>
        <CustomButton title="Ghi bữa ăn thủ công" testID="diary-manual-meal" onPress={() => navigation.navigate('MealReview', { date })} />

        <CustomButton title="Bữa ăn yêu thích" testID="diary-favorites" variant="outline" onPress={() => navigation.navigate('FavoriteMeals', { date })} />

        {error ? <CustomButton title={error} testID="diary-retry" variant="outline" onPress={refresh} /> : null}
        {loading && !displayedSummary ? <ActivityIndicator accessibilityLabel="Đang tải nhật ký" /> : null}
        {displayedSummary && (
          <CalorieSummaryCard
            consumedCalories={displayedSummary.totalCaloriesConsumed || 0}
            targetCalories={displayedSummary.calorieTarget || 2000}
            consumedProtein={displayedSummary.totalProteinConsumed || 0}
            targetProtein={displayedSummary.proteinTargetGrams || 150}
            consumedCarbs={displayedSummary.totalCarbsConsumed || 0}
            targetCarbs={displayedSummary.carbsTargetGrams || 225}
            consumedFat={displayedSummary.totalFatConsumed || 0}
            targetFat={displayedSummary.fatTargetGrams || 55}
          />
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Các bữa ăn đã ghi nhận ({displayedSummary?.meals?.length || 0})</Text>
        </View>

        {displayedSummary?.meals && displayedSummary.meals.length > 0 ? (
          displayedSummary.meals.map((meal) => (
            <MealCard
              key={meal.id}
              meal={meal}
              onPress={() => {
                Alert.alert(
                  meal.name || 'Chi tiết bữa ăn',
                  `Tổng calories: ${Math.round(meal.totalCalories)} kcal\nProtein: ${Math.round(meal.totalProtein)}g\nCarbs: ${Math.round(meal.totalCarbs)}g\nFat: ${Math.round(meal.totalFat)}g\n\nDanh sách món:\n` +
                    meal.items.map((i) => `• ${i.name}: ${Math.round(i.calories)} kcal (${i.estimatedWeightGrams || 0}g)`).join('\n'),
                  [
                    { text: 'Sửa bữa ăn', onPress: () => navigation.navigate('MealReview', { meal }) },
                    { text: 'Thao tác khác', onPress: () => {
                      const id = meal.id;
                      if (id == null) return;
                      Alert.alert(meal.name || 'Bữa ăn', undefined, [
                        { text: 'Đóng', style: 'cancel' },
                        { text: 'Lưu yêu thích', onPress: () => void addFavorite(id) },
                        { text: 'Xóa bữa ăn', style: 'destructive', onPress: () => void handleDeleteMeal(id) },
                      ]);
                    } },
                    { text: 'Đóng', style: 'cancel' },
                  ]
                );
              }}
            />
          ))
        ) : (
          !loading && !error && displayedSummary ? <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>🍽️</Text>
            <Text style={styles.emptyTitle}>Chưa có bữa ăn nào trong ngày này</Text>
            <Text style={styles.emptySubtitle}>
              Chụp ảnh đĩa thức ăn của bạn để Gemini AI tự động phân tích calo và macros!
            </Text>
          </View> : null
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '900',
    color: '#f8fafc',
  },
  dateText: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
    textTransform: 'capitalize',
  },
  scanQuickBtn: {
    backgroundColor: '#10b981',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  scanQuickText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  sectionHeader: {
    marginTop: 18,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
  },
  emptyContainer: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    borderStyle: 'dashed',
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
  },
});
