import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View, Alert } from 'react-native';
import { MealItem } from '../types';

interface AddMealItemModalProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (item: MealItem) => void;
}

export const AddMealItemModal: React.FC<AddMealItemModalProps> = ({ visible, onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('100');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');

  const handleReset = () => {
    setName('');
    setWeight('100');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    onClose();
  };

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tên món ăn');
      return;
    }

    const parse = (text: string) => Number(text.trim().replace(',', '.'));
    const weightNum = parse(weight);
    const caloriesNum = parse(calories);
    const proteinNum = parse(protein);
    const carbsNum = parse(carbs);
    const fatNum = parse(fat);
    if (weightNum <= 0 || !calories.trim() ||
        [weightNum, caloriesNum, proteinNum, carbsNum, fatNum].some(value => !Number.isFinite(value) || value < 0)) {
      Alert.alert('Giá trị không hợp lệ', 'Nhập khối lượng lớn hơn 0 và giá trị dinh dưỡng không âm.');
      return;
    }

    onAdd({
      name: name.trim(),
      estimatedWeightGrams: weightNum,
      servingSize: '1 phần',
      calories: caloriesNum,
      protein: proteinNum,
      carbs: carbsNum,
      fat: fatNum,
      fiber: 0,
    });

    handleReset();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleReset}>
      <Pressable style={styles.modalOverlay} onPress={handleReset}>
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.modalTitle}>Thêm món ăn bổ sung</Text>
          <Text style={styles.modalSubtitle}>Nhập thông tin món ăn vào danh sách bữa ăn</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Tên món ăn (*)</Text>
            <TextInput
              style={styles.textInput}
              testID="manual-item-name"
              value={name}
              onChangeText={setName}
              placeholder="Ví dụ: Dưa leo cắt lát"
              placeholderTextColor="#64748b"
              autoFocus
            />
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Khối lượng (g)</Text>
              <TextInput
                style={styles.textInput}
                testID="manual-item-weight"
                value={weight}
                onChangeText={setWeight}
                keyboardType="numeric"
                placeholder="100"
                placeholderTextColor="#64748b"
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Calo (kcal)</Text>
              <TextInput
                style={styles.textInput}
                testID="manual-item-calories"
                value={calories}
                onChangeText={setCalories}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#64748b"
              />
            </View>
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={[styles.inputLabel, { color: '#60A5FA' }]}>Protein (g)</Text>
              <TextInput
                style={styles.textInput}
                testID="manual-item-protein"
                value={protein}
                onChangeText={setProtein}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#64748b"
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={[styles.inputLabel, { color: '#FBBF24' }]}>Carbs (g)</Text>
              <TextInput
                style={styles.textInput}
                testID="manual-item-carbs"
                value={carbs}
                onChangeText={setCarbs}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#64748b"
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={[styles.inputLabel, { color: '#F472B6' }]}>Fat (g)</Text>
              <TextInput
                style={styles.textInput}
                testID="manual-item-fat"
                value={fat}
                onChangeText={setFat}
                keyboardType="numeric"
                placeholder="5"
                placeholderTextColor="#64748b"
              />
            </View>
          </View>

          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.cancelButton} onPress={handleReset}>
              <Text style={styles.cancelText}>Hủy bỏ</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmButton} onPress={handleSave}>
              <Text style={styles.confirmText}>Thêm món</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: '#1e293b',
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 12,
    color: '#f8fafc',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 16,
  },
  cancelButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#1e293b',
  },
  cancelText: {
    color: '#94a3b8',
    fontWeight: '600',
    fontSize: 14,
  },
  confirmButton: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#10b981',
  },
  confirmText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
});
