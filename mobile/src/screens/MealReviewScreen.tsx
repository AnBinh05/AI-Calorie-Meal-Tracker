import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TextInput, TouchableOpacity, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomButton } from '../components/CustomButton';
import { AddMealItemModal } from '../components/AddMealItemModal';
import { MealReviewItemCard } from '../components/MealReviewItemCard';
import { api, resolveMealImageUrl } from '../services/api';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';
import { localDateKey } from '../services/dates';
import { MealItem, MealType } from '../types';

export const MealReviewScreen = ({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'MealReview'>) => {
  const { imageUri, analysisResult, meal, date } = route.params;
  const [mealName, setMealName] = useState(meal?.name ?? analysisResult?.suggestedMealName ?? '');
  const [mealType, setMealType] = useState<MealType>(meal?.mealType ?? 'LUNCH');
  const [notes, setNotes] = useState(meal?.notes ?? '');
  const [items, setItems] = useState(() =>
    (meal?.items ?? analysisResult?.recognizedItems ?? []).map((item, key) => ({
      key, item, ai: Boolean(analysisResult || (item.confidenceScore != null && item.confidenceScore !== 1)),
      weight: String(item.estimatedWeightGrams ?? 100),
    })),
  );
  const nextKey = useRef(items.length);
  const savingRef = useRef(false);
  const healthTip = meal?.healthTip ?? analysisResult?.healthTip;
  const [saving, setSaving] = useState(false);
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);

  const mealTypes: { type: MealType; label: string }[] = [
    { type: 'BREAKFAST', label: 'Sáng' },
    { type: 'LUNCH', label: 'Trưa' },
    { type: 'DINNER', label: 'Tối' },
    { type: 'SNACK', label: 'Phụ' },
  ];

  const handleUpdateItemWeight = (index: number, weight: string) => {
    setItems(current => current.map((draft, position) => position === index ? { ...draft, weight } : draft));
  };

  const handleRemoveItem = (index: number) => {
    setItems(current => current.filter((_, position) => position !== index));
  };

  const handleAddItem = (item: MealItem) => {
    const key = nextKey.current++;
    setItems(current => [...current, { key, item, ai: false, weight: String(item.estimatedWeightGrams ?? 100) }]);
  };

  const nutritionItems = items.map(({ item, weight }) => {
    const grams = Number(weight.replace(',', '.'));
    if (!Number.isFinite(grams) || grams <= 0) return item;
    const ratio = grams / (item.estimatedWeightGrams || 100);
    return {
      ...item,
      estimatedWeightGrams: grams,
      calories: item.calories * ratio,
      protein: (item.protein ?? 0) * ratio,
      carbs: (item.carbs ?? 0) * ratio,
      fat: (item.fat ?? 0) * ratio,
      fiber: (item.fiber ?? 0) * ratio,
    };
  });

  const totalCalories = nutritionItems.reduce((sum, i) => sum + (i.calories || 0), 0);
  const totalProtein = nutritionItems.reduce((sum, i) => sum + (i.protein || 0), 0);
  const totalCarbs = nutritionItems.reduce((sum, i) => sum + (i.carbs || 0), 0);
  const totalFat = nutritionItems.reduce((sum, i) => sum + (i.fat || 0), 0);

  const handleSaveMeal = async () => {
    if (savingRef.current) return;
    if (items.length === 0) {
      Alert.alert('Lỗi', 'Bữa ăn phải có ít nhất 1 món');
      return;
    }

    if (items.some(({ weight }) => {
      const grams = Number(weight.replace(',', '.'));
      return !Number.isFinite(grams) || grams <= 0;
    })) {
      Alert.alert('Khối lượng không hợp lệ', 'Nhập số gam lớn hơn 0 cho từng món.');
      return;
    }

    try {
      savingRef.current = true;
      setSaving(true);
      const payload = {
        mealDate: meal?.mealDate ?? date ?? localDateKey(),
        mealType,
        name: mealName.trim(),
        imageUrl: analysisResult?.imageUrl,
        healthTip,
        notes: notes.trim(),
        items: nutritionItems,
      };
      const res = meal?.id == null ? await api.saveMeal(payload) : await api.updateMeal(meal.id, payload);

      if (res.success) {
        navigation.goBack();
        navigation.navigate('MainTabs', { screen: 'DiaryTab' });
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu bữa ăn');
      }
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Đã xảy ra lỗi khi lưu bữa ăn');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.title}>{meal ? 'Chỉnh sửa bữa ăn' : analysisResult ? 'Kiểm tra kết quả AI' : 'Ghi bữa ăn thủ công'}</Text>
          <Text style={styles.subtitle}>Kiểm tra các món và khẩu phần trước khi lưu.</Text>
        </View>

        {(imageUri ?? meal?.imageUrl) ? (
          <Image source={{ uri: imageUri ?? resolveMealImageUrl(meal?.imageUrl) }} style={styles.mealPreview} resizeMode="cover" />
        ) : null}

        {/* Meal Type Selector */}
        <View style={styles.typeSelector}>
          {mealTypes.map((t) => (
            <TouchableOpacity
              key={t.type}
              style={[styles.typeButton, mealType === t.type && styles.typeButtonActive]}
              testID={`meal-type-${t.type}`}
              accessibilityRole="button"
              accessibilityState={{ selected: mealType === t.type }}
              onPress={() => setMealType(t.type)}
            >
              <Text style={[styles.typeText, mealType === t.type && styles.typeTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Meal Name Input */}
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Tên bữa ăn</Text>
          <TextInput
            style={styles.textInput}
            testID="meal-name"
            accessibilityLabel="Tên bữa ăn"
            value={mealName}
            onChangeText={setMealName}
            placeholder="Ví dụ: Cơm gà xối mỡ"
            placeholderTextColor="#64748b"
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Ghi chú</Text>
          <TextInput style={styles.textInput} testID="meal-notes" accessibilityLabel="Ghi chú" value={notes} onChangeText={setNotes} />
        </View>

        {/* Nutrition Summary Box */}
        <View style={styles.summaryBox}>
          <View style={styles.macroCol}>
            <Text style={styles.summaryValue}>{Math.round(totalCalories)}</Text>
            <Text style={styles.summaryLabel}>Calories (kcal)</Text>
          </View>
          <View style={styles.macroCol}>
            <Text style={[styles.summaryValue, { color: colors.protein }]}>{Math.round(totalProtein)}g</Text>
            <Text style={styles.summaryLabel}>Protein</Text>
          </View>
          <View style={styles.macroCol}>
            <Text style={[styles.summaryValue, { color: colors.carbs }]}>{Math.round(totalCarbs)}g</Text>
            <Text style={styles.summaryLabel}>Carbs</Text>
          </View>
          <View style={styles.macroCol}>
            <Text style={[styles.summaryValue, { color: colors.fat }]}>{Math.round(totalFat)}g</Text>
            <Text style={styles.summaryLabel}>Fat</Text>
          </View>
        </View>

        {/* Health Tip */}
        {healthTip ? (
          <View style={styles.tipBox}>
            <Text style={styles.tipTitle}>💡 Lời khuyên dinh dưỡng từ AI</Text>
            <Text style={styles.tipText}>{healthTip}</Text>
          </View>
        ) : null}

        {/* Item List Header */}
        <View style={styles.itemsHeader}>
          <Text style={styles.sectionTitle}>Món trong bữa ({items.length})</Text>
          <TouchableOpacity testID="add-meal-item" onPress={() => setIsAddModalVisible(true)}>
            <Text style={styles.addItemBtn}>+ Thêm món</Text>
          </TouchableOpacity>
        </View>

        {/* Modular Item Cards */}
        {items.map((item, index) => (
          <MealReviewItemCard
            key={item.key}
            item={nutritionItems[index]}
            weight={item.weight}
            ai={item.ai}
            index={index}
            onUpdateWeight={handleUpdateItemWeight}
            onRemove={handleRemoveItem}
          />
        ))}

        <CustomButton
          testID="save-meal"
          title="Lưu vào nhật ký dinh dưỡng"
          onPress={handleSaveMeal}
          loading={saving}
          style={{ marginTop: 24, marginBottom: 40 }}
        />
        <CustomButton title="Quay lại" testID="cancel-meal-review" variant="outline" disabled={saving} onPress={navigation.goBack} />
      </ScrollView>

      {/* Cross-platform Modal for adding custom items */}
      <AddMealItemModal
        visible={isAddModalVisible}
        onClose={() => setIsAddModalVisible(false)}
        onAdd={handleAddItem}
      />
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
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f8fafc',
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    textAlign: 'center',
  },
  mealPreview: {
    width: '100%',
    height: 180,
    borderRadius: 16,
    marginBottom: 16,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: '#0f172a',
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  typeButtonActive: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  typeText: {
    color: '#94a3b8',
    fontWeight: '600',
    fontSize: 13,
  },
  typeTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 16,
    color: '#f8fafc',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  summaryBox: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  macroCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontVariant: ['tabular-nums'],
    fontSize: 18,
    fontWeight: '800',
    color: '#10b981',
  },
  summaryLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  tipBox: {
    backgroundColor: '#064e3b',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  tipTitle: {
    color: '#a7f3d0',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  tipText: {
    color: '#d1fae5',
    fontSize: 12,
    lineHeight: 18,
  },
  itemsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
  },
  addItemBtn: {
    color: '#10b981',
    fontWeight: '700',
    fontSize: 13,
  },
});
