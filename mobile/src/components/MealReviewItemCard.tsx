import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MealItem } from '../types';

interface MealReviewItemCardProps {
  item: MealItem;
  index: number;
  weight: string;
  ai: boolean;
  onUpdateWeight: (index: number, gramsStr: string) => void;
  onRemove: (index: number) => void;
}

export const MealReviewItemCard: React.FC<MealReviewItemCardProps> = ({
  item,
  index,
  weight,
  ai,
  onUpdateWeight,
  onRemove,
}) => {
  return (
    <View style={styles.itemRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemNutri}>{ai ? "✨ AI Scan" : "✍️ Thủ công"}</Text>
        <Text style={styles.itemNutri}>
          {Math.round(item.calories)} kcal • P: {Math.round(item.protein || 0)}g • C: {Math.round(item.carbs || 0)}g • F: {Math.round(item.fat || 0)}g
        </Text>
      </View>

      <View style={styles.weightEditBox}>
        <TextInput
          style={styles.weightInput}
          keyboardType="numeric"
          testID={`meal-weight-${index}`}
          accessibilityLabel={`Khối lượng món ${item.name}, tính bằng gam`}
          value={weight}
          onChangeText={text => onUpdateWeight(index, text)}
        />
        <Text style={styles.unitText}>g</Text>
      </View>

      <TouchableOpacity
        style={styles.removeBtn}
        onPress={() => onRemove(index)}
        testID={`remove-meal-item-${index}`}
        accessibilityLabel={`Xóa món ${item.name}`}
        accessibilityRole="button"
      >
        <Text style={styles.removeBtnText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 12,
    marginVertical: 4,
  },
  itemName: {
    color: '#f8fafc',
    fontWeight: '600',
    fontSize: 14,
    marginBottom: 2,
  },
  itemNutri: {
    fontVariant: ['tabular-nums'],
    color: '#94a3b8',
    fontSize: 11,
  },
  weightEditBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 36,
    marginRight: 8,
  },
  weightInput: {
    fontVariant: ['tabular-nums'],
    color: '#f8fafc',
    fontWeight: '700',
    fontSize: 13,
    width: 45,
    textAlign: 'center',
  },
  unitText: {
    color: '#64748b',
    fontSize: 12,
  },
  removeBtn: {
    padding: 6,
  },
  removeBtnText: {
    color: '#ef4444',
    fontSize: 16,
    fontWeight: '700',
  },
});
